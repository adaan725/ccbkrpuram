import { buildTicketPdf } from "@/lib/ticket-pdf";
import { randomHex, sha256Hex } from "@/lib/server-utils";
import type { SupabaseClient } from "@supabase/supabase-js";

export const RESEND_API_KEY = process.env["RESEND_API_KEY"] || "";
export const BREVO_API_KEY = process.env["BREVO_API_KEY"] || "";
export const SENDER_EMAIL = process.env["SENDER_EMAIL"] || "";
export const REPLY_TO_EMAIL = process.env["REPLY_TO_EMAIL"] || "";

function parseSender(raw: string): { name: string; email: string } {
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return { name: (match[1] ?? "").trim() || "Cambridge@INARA 2026", email: (match[2] ?? "").trim() };
  }
  return { name: "Cambridge@INARA 2026", email: raw.trim() };
}

async function dispatchEmailViaResend({
  to,
  subject,
  html,
  attachments,
}: {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: string }>;
}): Promise<{ ok: boolean; id?: string; error?: string; isLimitReached?: boolean }> {
  if (!RESEND_API_KEY || !SENDER_EMAIL) {
    return { ok: false, error: "Resend email credentials are not configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: SENDER_EMAIL,
        to: [to],
        ...(REPLY_TO_EMAIL ? { reply_to: REPLY_TO_EMAIL } : {}),
        subject,
        html,
        attachments: attachments ?? [],
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      const msg = body.message || "Resend error";
      const isLimit = res.status === 429 || msg.toLowerCase().includes("daily") || msg.toLowerCase().includes("limit") || msg.toLowerCase().includes("quota");
      return { ok: false, error: msg, isLimitReached: isLimit };
    }
    return { ok: true, id: body.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Resend network error" };
  }
}

async function dispatchEmailViaBrevo({
  to,
  name,
  subject,
  html,
  attachments,
}: {
  to: string;
  name: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: string }>;
}): Promise<{ ok: boolean; id?: string; error?: string; isLimitReached?: boolean }> {
  const sender = parseSender(SENDER_EMAIL);
  if (!BREVO_API_KEY || !sender.email) {
    return { ok: false, error: "Brevo email credentials are not configured" };
  }
  try {
    const payload: Record<string, any> = {
      sender,
      to: [{ email: to, name: name || "Participant" }],
      ...(REPLY_TO_EMAIL ? { replyTo: { email: REPLY_TO_EMAIL, name: sender.name } } : {}),
      subject,
      htmlContent: html,
    };
    if (attachments && attachments.length > 0) {
      payload.attachment = attachments.map((a) => ({
        name: a.filename,
        content: a.content,
      }));
    }
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": BREVO_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
    if (!res.ok) {
      const msg = body.message || "Brevo error";
      const isLimit = res.status === 429 || res.status === 402 || msg.toLowerCase().includes("limit") || msg.toLowerCase().includes("credit") || msg.toLowerCase().includes("quota");
      return { ok: false, error: msg, isLimitReached: isLimit };
    }
    return { ok: true, id: body.messageId };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Brevo network error" };
  }
}

async function dispatchEmailWithFailover({
  to,
  name,
  subject,
  html,
  attachments,
}: {
  to: string;
  name: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: string }>;
}): Promise<{ ok: boolean; id?: string; provider: "resend" | "brevo"; error?: string; isLimitReached?: boolean }> {
  // 1. Try Resend (Primary, 100 emails/day)
  const resendResult = await dispatchEmailViaResend({ to, subject, html, attachments });
  if (resendResult.ok) {
    return { ok: true, id: resendResult.id, provider: "resend" };
  }

  console.warn("Primary provider (Resend) failed (" + resendResult.error + "). Seamlessly failing over to Brevo...");

  // 2. Failover to Brevo (Secondary, 300 emails/day)
  const brevoResult = await dispatchEmailViaBrevo({ to, name, subject, html, attachments });
  if (brevoResult.ok) {
    return { ok: true, id: brevoResult.id, provider: "brevo" };
  }

  console.warn("Secondary provider (Brevo) failed (" + brevoResult.error + ").");

  return {
    ok: false,
    provider: "resend",
    error: brevoResult.error || resendResult.error || "All email providers exhausted",
    isLimitReached: Boolean(resendResult.isLimitReached && brevoResult.isLimitReached),
  };
}

export async function sendTicketEmail({
  registrationId,
  sb,
  origin = "https://ccbkrpuram.in",
  isRetry = false,
  accessToken,
}: {
  registrationId: string;
  sb: SupabaseClient;
  origin?: string;
  isRetry?: boolean;
  accessToken?: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    // 1. Fetch registration details
    const { data: reg, error: regErr } = await sb
      .from("registrations")
      .select("id, ref, leader_name, email, mobile, team_name, amount, participant_count, status, event_id, events(id, name, instructions, whatsapp_group_url)")
      .eq("id", registrationId)
      .maybeSingle();

    if (regErr || !reg) {
      return { ok: false, error: "Registration not found" };
    }

    if (!reg.email) {
      return { ok: false, error: "No email address found for this registration" };
    }

    // 2. Fetch active ticket
    const { data: ticket, error: ticketErr } = await sb
      .from("tickets")
      .select("ticket_code, token, status")
      .eq("registration_id", reg.id)
      .eq("status", "ACTIVE")
      .maybeSingle();

    if (ticketErr || !ticket) {
      return { ok: false, error: "No active ticket found for this registration" };
    }

    // 3. Fetch fest settings
    const { data: settings } = await sb
      .from("fest_settings")
      .select("fest_name, event_dates, venue, college_name, logo_url")
      .eq("id", 1)
      .single();

    // 4. Fetch team members
    const { data: members } = await sb
      .from("team_members")
      .select("name")
      .eq("registration_id", reg.id)
      .order("position");

    // 5. Generate or reuse active access token for direct 1-click ticket link
    const token = accessToken || randomHex(32);
    if (!accessToken) {
      await sb
        .from("registrations")
        .update({ access_token_hash: await sha256Hex(token) })
        .eq("id", reg.id);
    }

    const ticketUrl = `${origin}/r/${token}`;
    const lookupUrl = `${origin}/lookup`;

    // 6. Generate QR Code matrix
    const QR = await import("qrcode");
    const qr = QR.create(ticket.token, { errorCorrectionLevel: "M" });

    // 7. Load logo bytes if available
    let logoBytes: Uint8Array | null = null;
    if (settings?.logo_url) {
      try {
        const logoRes = await fetch(new URL(settings.logo_url, origin));
        if (logoRes.ok) logoBytes = new Uint8Array(await logoRes.arrayBuffer());
      } catch {
        /* optional logo */
      }
    }

    // 8. Build the official A4 Ticket PDF
    const ev = Array.isArray(reg.events) ? reg.events[0] : reg.events;
    const eventName = ev?.name ?? "Event";

    const pdfBytes = await buildTicketPdf({
      festName: settings?.fest_name ?? "Cambridge@INARA 2026",
      dates: settings?.event_dates ?? "May 2026",
      venue: settings?.venue ?? "Campus Grounds",
      logoBytes,
      eventName,
      leaderName: reg.leader_name,
      teamName: reg.team_name,
      ref: reg.ref,
      ticketCode: ticket.ticket_code,
      participants: reg.participant_count,
      qrModules: { size: qr.modules.size, data: qr.modules.data },
      members: [reg.leader_name, ...(members ?? []).map((m) => m.name)],
      instructions: ev?.instructions ?? "",
    });

    const base64Pdf = Buffer.from(pdfBytes).toString("base64");
    const festName = settings?.fest_name ?? "Cambridge@INARA 2026";
    const collegeName = settings?.college_name ?? "Cambridge Institute of Technology";
    const venue = settings?.venue ?? "College Campus";
    const dates = settings?.event_dates ?? "";

    // 9. Compose Festive, Professional HTML Email
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Ticket for ${eventName} — ${festName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #08071a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3f4f6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #08071a; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #11102b; border: 1px solid #272556; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #2b1055, #7597de); padding: 35px 25px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 26px; font-weight: 800; letter-spacing: 1px;">${festName}</h1>
              <p style="margin: 6px 0 0 0; color: #e0e7ff; font-size: 13px; text-transform: uppercase; letter-spacing: 2px;">POWER TO CREATE</p>
              <p style="margin: 4px 0 0 0; color: #c7d2fe; font-size: 12px;">${collegeName}</p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 30px 25px;">
              <div style="background-color: rgba(16, 185, 129, 0.1); border: 1px solid #10b981; border-radius: 10px; padding: 12px 18px; margin-bottom: 24px; text-align: center;">
                <span style="color: #10b981; font-weight: bold; font-size: 15px;">✅ Payment Verified & Registration Confirmed</span>
              </div>

              <h2 style="margin: 0 0 12px 0; color: #ffffff; font-size: 20px;">Hey ${reg.leader_name}! 👋</h2>
              <p style="margin: 0 0 20px 0; color: #9ca3af; font-size: 14px; line-height: 1.6;">
                Great news! Your payment has been confirmed by fest coordinators. Your official festival entry ticket is ready below.
              </p>

              <!-- Ticket Info Box -->
              <table role="presentation" width="100%" style="background-color: #18163b; border: 1px solid #2c2966; border-radius: 12px; margin-bottom: 24px;" cellpadding="14">
                <tr>
                  <td style="border-bottom: 1px solid #2c2966; color: #9ca3af; font-size: 13px;">Event</td>
                  <td style="border-bottom: 1px solid #2c2966; color: #ffffff; font-weight: bold; font-size: 14px; text-align: right;">${eventName}</td>
                </tr>
                <tr>
                  <td style="border-bottom: 1px solid #2c2966; color: #9ca3af; font-size: 13px;">Booking Ref</td>
                  <td style="border-bottom: 1px solid #2c2966; font-family: monospace; color: #fb7185; font-weight: bold; font-size: 15px; text-align: right;">${reg.ref}</td>
                </tr>
                <tr>
                  <td style="border-bottom: 1px solid #2c2966; color: #9ca3af; font-size: 13px;">Ticket Code</td>
                  <td style="border-bottom: 1px solid #2c2966; font-family: monospace; color: #38bdf8; font-weight: bold; font-size: 14px; text-align: right;">${ticket.ticket_code}</td>
                </tr>
                ${reg.team_name ? `<tr><td style="border-bottom: 1px solid #2c2966; color: #9ca3af; font-size: 13px;">Team Name</td><td style="border-bottom: 1px solid #2c2966; color: #ffffff; text-align: right;">${reg.team_name}</td></tr>` : ""}
                <tr>
                  <td style="color: #9ca3af; font-size: 13px;">Amount Paid</td>
                  <td style="color: #10b981; font-weight: bold; font-size: 15px; text-align: right;">${reg.amount === 0 ? "Free Entry" : `₹${reg.amount}`}</td>
                </tr>
              </table>

              <!-- Big Action Button -->
              <div style="text-align: center; margin: 30px 0;">
                <a href="${ticketUrl}" style="background: linear-gradient(135deg, #f43f5e, #fb7185); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-weight: bold; font-size: 16px; display: inline-block; box-shadow: 0 4px 15px rgba(244, 63, 94, 0.4);">
                  🎟️ View Your QR Entry Pass
                </a>
                <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 12px;">Link: <a href="${ticketUrl}" style="color: #818cf8; text-decoration: underline;">${ticketUrl}</a></p>
              </div>

              <!-- PDF Attachment Notice -->
              <div style="background-color: #1e1b4b; border-left: 4px solid #6366f1; border-radius: 8px; padding: 14px 16px; margin-bottom: 24px;">
                <p style="margin: 0; color: #c7d2fe; font-size: 13px; font-weight: 600;">📎 PDF Ticket Attached</p>
                <p style="margin: 4px 0 0 0; color: #a5b4fc; font-size: 12px; line-height: 1.5;">
                  Your official pass (<strong>INARA-ticket-${ticket.ticket_code}.pdf</strong>) is attached to this email. You can present either the live QR screen or the downloaded PDF at the gate.
                </p>
              </div>

              <!-- Important Instructions -->
              <div style="border-top: 1px solid #272556; padding-top: 20px; font-size: 12px; color: #9ca3af; line-height: 1.6;">
                <strong style="color: #ffffff;">Important Reminders:</strong><br>
                • <strong>Dates:</strong> ${dates || "See schedule on website"}<br>
                • <strong>Venue:</strong> ${venue}<br>
                • All participants must carry a valid College ID Card along with this entry pass.<br>
                • You can also recover your ticket anytime at <a href="${lookupUrl}" style="color: #818cf8; text-decoration: underline;">${lookupUrl}</a> using your registered mobile number (${reg.mobile}) or reference code (${reg.ref}).
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0b0a1d; padding: 20px; text-align: center; border-top: 1px solid #1f1d42; font-size: 11px; color: #6b7280;">
              <p style="margin: 0;">${festName} · ${collegeName}</p>
              <p style="margin: 4px 0 0 0;">Questions? Reply to this email or visit <a href="${origin}/help" style="color: #9ca3af; text-decoration: underline;">Help & Rules</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();

    // 10. Send via Resend (Primary) with automated failover to Brevo (Secondary)
    const sendResult = await dispatchEmailWithFailover({
      to: reg.email,
      name: reg.leader_name,
      subject: `🎟️ Ticket Confirmed: ${eventName} — ${festName}`,
      html,
      attachments: [
        {
          filename: `INARA-ticket-${ticket.ticket_code}.pdf`,
          content: base64Pdf,
        },
      ],
    });

    if (!sendResult.ok) {
      console.error("All email providers failed:", sendResult.error);
      if (!isRetry) {
        // Enqueue email for automatic next-day delivery
        const { data: existing } = await sb
          .from("audit_logs")
          .select("id, details")
          .eq("action", "EMAIL_QUEUED")
          .eq("entity_id", reg.id)
          .limit(1);

        const alreadyPending = existing?.some((l) => (l.details as Record<string, any>)?.status === "PENDING");
        if (!alreadyPending) {
          await sb.from("audit_logs").insert({
            actor: "system",
            action: "EMAIL_QUEUED",
            entity: "registration",
            entity_id: reg.id,
            details: {
              type: "TICKET",
              registration_id: reg.id,
              email: reg.email,
              event: eventName,
              status: "PENDING",
              error: sendResult.error ?? "Daily quota limit reached on all providers",
              attempts: 1,
              queued_at: new Date().toISOString(),
            },
          });
        }
      }
      return { ok: false, error: sendResult.error ?? "Email delivery delayed (queued for next-day retry)" };
    }

    // Mark any existing queued entry as DELIVERED
    const { data: existingQueue } = await sb
      .from("audit_logs")
      .select("id, details")
      .eq("action", "EMAIL_QUEUED")
      .eq("entity_id", reg.id);

    for (const qItem of existingQueue ?? []) {
      const qDetails = (qItem.details as Record<string, any>) || {};
      if (qDetails.status === "PENDING") {
        await sb
          .from("audit_logs")
          .update({
            details: {
              ...qDetails,
              status: "DELIVERED",
              delivered_at: new Date().toISOString(),
              message_id: sendResult.id,
              provider: sendResult.provider,
            },
          })
          .eq("id", qItem.id);
      }
    }

    // 11. Log success to audit_logs
    await sb.from("audit_logs").insert({
      actor: "system",
      action: "TICKET_EMAIL_SENT",
      entity: "ticket",
      entity_id: ticket.ticket_code,
      details: {
        registration_id: reg.id,
        email: reg.email,
        message_id: sendResult.id,
        provider: sendResult.provider,
        event: eventName,
      },
    });

    return { ok: true, id: sendResult.id };
  } catch (err) {
    console.error("sendTicketEmail error:", err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email" };
  }
}

export async function sendPaymentRejectionEmail({
  registrationId,
  reason,
  kind = "REJECT",
  sb,
  origin = "https://ccbkrpuram.in",
  isRetry = false,
}: {
  registrationId: string;
  reason: string;
  kind?: "REJECT" | "CORRECTION";
  sb: SupabaseClient;
  origin?: string;
  isRetry?: boolean;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    // 1. Fetch registration
    const { data: reg, error: regErr } = await sb
      .from("registrations")
      .select("id, ref, leader_name, email, mobile, amount, events(id, name)")
      .eq("id", registrationId)
      .maybeSingle();

    if (regErr || !reg || !reg.email) {
      return { ok: false, error: "Registration or student email not found" };
    }

    // 2. Fetch fest settings
    const { data: settings } = await sb
      .from("fest_settings")
      .select("fest_name, upi_id, upi_payee_name, college_name")
      .eq("id", 1)
      .single();

    // 3. Generate a fresh access token for direct resubmission
    const token = randomHex(32);
    await sb
      .from("registrations")
      .update({ access_token_hash: await sha256Hex(token) })
      .eq("id", reg.id);

    const uploadUrl = `${origin}/r/${token}`;
    const lookupUrl = `${origin}/lookup`;
    const ev = Array.isArray(reg.events) ? reg.events[0] : reg.events;
    const eventName = ev?.name ?? "your event";
    const festName = settings?.fest_name ?? "Cambridge@INARA 2026";
    const collegeName = settings?.college_name ?? "Cambridge Institute of Technology";
    const isCorrection = kind === "CORRECTION";

    const title = isCorrection ? "Correction Needed for Your Payment" : "Payment Verification Update";
    const badgeColor = isCorrection ? "#f59e0b" : "#ef4444";
    const badgeText = isCorrection ? "⚠️ Correction Requested" : "❌ Payment Not Confirmed";

    // 4. HTML Email template
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — ${festName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #08071a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3f4f6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #08071a; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #11102b; border: 1px solid #272556; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #1e1b4b, #312e81); padding: 30px 25px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 800;">${festName}</h1>
              <p style="margin: 4px 0 0 0; color: #c7d2fe; font-size: 12px;">${collegeName}</p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 30px 25px;">
              <div style="background-color: rgba(${isCorrection ? "245, 158, 11" : "239, 68, 68"}, 0.1); border: 1px solid ${badgeColor}; border-radius: 10px; padding: 12px 18px; margin-bottom: 24px; text-align: center;">
                <span style="color: ${badgeColor}; font-weight: bold; font-size: 15px;">${badgeText}</span>
              </div>

              <h2 style="margin: 0 0 12px 0; color: #ffffff; font-size: 19px;">Hey ${reg.leader_name}! 👋</h2>
              <p style="margin: 0 0 20px 0; color: #9ca3af; font-size: 14px; line-height: 1.6;">
                Our fest coordinators reviewed your payment submission for <strong>${eventName}</strong> (Ref: <code style="color: #fb7185;">${reg.ref}</code>), but were unable to verify it.
              </p>

              <!-- Reason Box -->
              <div style="background-color: #18163b; border-left: 4px solid ${badgeColor}; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="margin: 0; color: #e5e7eb; font-size: 13px; font-weight: 600;">Coordinator's Note:</p>
                <p style="margin: 6px 0 0 0; color: #fca5a5; font-size: 14px; line-height: 1.5; font-family: sans-serif;">
                  "${reason}"
                </p>
              </div>

              <!-- Action instructions -->
              <p style="margin: 0 0 20px 0; color: #d1d5db; font-size: 14px; line-height: 1.6;">
                Don't worry! Your registration slot is saved. Please check your payment details and upload a clear screenshot of your UPI receipt with the 12-digit UTR/reference number clearly visible.
              </p>

              <!-- Big Button -->
              <div style="text-align: center; margin: 30px 0;">
                <a href="${uploadUrl}" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-weight: bold; font-size: 15px; display: inline-block; box-shadow: 0 4px 15px rgba(245, 158, 11, 0.4);">
                  📤 Click Here to Resubmit Payment Screenshot
                </a>
                <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 12px;">Direct link: <a href="${uploadUrl}" style="color: #818cf8; text-decoration: underline;">${uploadUrl}</a></p>
              </div>

              <!-- Official UPI Details Reminder -->
              ${settings?.upi_id ? `
              <div style="background-color: #131131; border: 1px solid #272556; border-radius: 10px; padding: 14px 16px; margin-bottom: 24px; font-size: 13px;">
                <p style="margin: 0 0 6px 0; color: #9ca3af; font-size: 12px; text-transform: uppercase;">Official Fest Payment Details:</p>
                <p style="margin: 0; color: #ffffff;"><strong>UPI ID:</strong> <code style="color: #38bdf8;">${settings.upi_id}</code></p>
                ${settings.upi_payee_name ? `<p style="margin: 4px 0 0 0; color: #9ca3af;"><strong>Payee:</strong> ${settings.upi_payee_name}</p>` : ""}
                <p style="margin: 4px 0 0 0; color: #10b981;"><strong>Expected Fee:</strong> ₹${reg.amount}</p>
              </div>` : ""}

              <!-- Footer note -->
              <div style="border-top: 1px solid #272556; padding-top: 18px; font-size: 12px; color: #9ca3af; line-height: 1.6;">
                You can also find your registration anytime at <a href="${lookupUrl}" style="color: #818cf8; text-decoration: underline;">${lookupUrl}</a> by entering your mobile (${reg.mobile}) or reference code (${reg.ref}).
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0b0a1d; padding: 18px; text-align: center; border-top: 1px solid #1f1d42; font-size: 11px; color: #6b7280;">
              <p style="margin: 0;">${festName} · ${collegeName}</p>
              <p style="margin: 4px 0 0 0;">Questions? Reply directly to this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();

    // 5. Send via Resend (Primary) with automated failover to Brevo (Secondary)
    const sendResult = await dispatchEmailWithFailover({
      to: reg.email,
      name: reg.leader_name,
      subject: `⚠️ Action Required: Payment Update for ${eventName} — ${festName}`,
      html,
    });

    if (!sendResult.ok) {
      console.error("All email providers failed for rejection notice:", sendResult.error);
      if (!isRetry) {
        const { data: existing } = await sb
          .from("audit_logs")
          .select("id, details")
          .eq("action", "EMAIL_QUEUED")
          .eq("entity_id", reg.id)
          .limit(1);

        const alreadyPending = existing?.some((l) => (l.details as Record<string, any>)?.status === "PENDING");
        if (!alreadyPending) {
          await sb.from("audit_logs").insert({
            actor: "system",
            action: "EMAIL_QUEUED",
            entity: "registration",
            entity_id: reg.id,
            details: {
              type: "REJECTION",
              registration_id: reg.id,
              reason,
              kind,
              email: reg.email,
              event: eventName,
              status: "PENDING",
              error: sendResult.error ?? "Daily quota limit reached on all providers",
              attempts: 1,
              queued_at: new Date().toISOString(),
            },
          });
        }
      }
      return { ok: false, error: sendResult.error ?? "Email delivery delayed (queued for next-day retry)" };
    }

    // Mark any existing queued entry as DELIVERED
    const { data: existingQueue } = await sb
      .from("audit_logs")
      .select("id, details")
      .eq("action", "EMAIL_QUEUED")
      .eq("entity_id", reg.id);

    for (const qItem of existingQueue ?? []) {
      const qDetails = (qItem.details as Record<string, any>) || {};
      if (qDetails.status === "PENDING") {
        await sb
          .from("audit_logs")
          .update({
            details: {
              ...qDetails,
              status: "DELIVERED",
              delivered_at: new Date().toISOString(),
              message_id: sendResult.id,
              provider: sendResult.provider,
            },
          })
          .eq("id", qItem.id);
      }
    }

    // 6. Audit log
    await sb.from("audit_logs").insert({
      actor: "system",
      action: "PAYMENT_REJECTION_EMAIL_SENT",
      entity: "registration",
      entity_id: reg.id,
      details: {
        email: reg.email,
        message_id: sendResult.id,
        provider: sendResult.provider,
        reason,
        kind,
      },
    });

    return { ok: true, id: sendResult.id };
  } catch (err) {
    console.error("sendPaymentRejectionEmail error:", err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email" };
  }
}

export async function getQueuedEmailsCount(sb: SupabaseClient): Promise<number> {
  try {
    const { data: logs } = await sb
      .from("audit_logs")
      .select("id, details")
      .eq("action", "EMAIL_QUEUED")
      .limit(200);

    if (!logs) return 0;
    return logs.filter((l) => (l.details as Record<string, any>)?.status === "PENDING").length;
  } catch {
    return 0;
  }
}

export async function processQueuedEmails(sb: SupabaseClient): Promise<{
  processed: number;
  success: number;
  failed: number;
  remaining: number;
}> {
  try {
    const { data: logs, error } = await sb
      .from("audit_logs")
      .select("id, entity_id, details")
      .eq("action", "EMAIL_QUEUED")
      .order("created_at", { ascending: true })
      .limit(100);

    if (error || !logs) {
      return { processed: 0, success: 0, failed: 0, remaining: 0 };
    }

    const pendingLogs = logs.filter((log) => {
      const details = log.details as Record<string, any> | null;
      return details && details.status === "PENDING";
    });

    if (pendingLogs.length === 0) {
      return { processed: 0, success: 0, failed: 0, remaining: 0 };
    }

    let success = 0;
    let failed = 0;

    for (const log of pendingLogs) {
      const details = (log.details as Record<string, any>) || {};
      const regId = (log.entity_id || details.registration_id) as string;

      if (!regId) continue;

      let res: { ok: boolean; id?: string; error?: string };

      if (details.type === "REJECTION") {
        res = await sendPaymentRejectionEmail({
          registrationId: regId,
          reason: details.reason || "Payment details could not be verified",
          kind: details.kind || "REJECT",
          sb,
          isRetry: true,
        });
      } else {
        res = await sendTicketEmail({
          registrationId: regId,
          sb,
          isRetry: true,
        });
      }

      if (res.ok) {
        success++;
        await sb
          .from("audit_logs")
          .update({
            details: {
              ...details,
              status: "DELIVERED",
              delivered_at: new Date().toISOString(),
              message_id: res.id,
            },
          })
          .eq("id", log.id);
      } else {
        failed++;
        await sb
          .from("audit_logs")
          .update({
            details: {
              ...details,
              attempts: (details.attempts || 1) + 1,
              last_retry_at: new Date().toISOString(),
              last_error: res.error,
            },
          })
          .eq("id", log.id);

        const errLower = (res.error || "").toLowerCase();
        if (errLower.includes("daily") || errLower.includes("limit") || errLower.includes("quota") || errLower.includes("429")) {
          break;
        }
      }
    }

    return {
      processed: success + failed,
      success,
      failed,
      remaining: pendingLogs.length - success,
    };
  } catch (err) {
    console.error("processQueuedEmails error:", err);
    return { processed: 0, success: 0, failed: 0, remaining: 0 };
  }
}
