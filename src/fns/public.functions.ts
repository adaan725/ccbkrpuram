import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { registrationSchema } from "@/lib/registration-schema";
import { calculateFee, isFreeEvent, validateParticipantCount } from "@/lib/fees";
import { publicEvent } from "@/lib/event-whatsapp";
import { activeEvents } from "@/lib/event-editor";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function rateLimit(key: string, max: number, windowSeconds: number) {
  const sb = await admin();
  const { data, error } = await sb.rpc("hit_rate_limit", { _key: key, _max: max, _window_seconds: windowSeconds });
  if (error) throw new Error("Service temporarily unavailable");
  if (!data) throw new Error("Too many attempts. Please wait a few minutes and try again.");
}

async function ip() {
  const { clientIp } = await import("@/lib/server-utils");
  return clientIp(new Headers(getRequestHeaders() as unknown as HeadersInit));
}

async function resolvePageContent(sb: Awaited<ReturnType<typeof admin>>, content: unknown) {
  return Object.fromEntries(await Promise.all(Object.entries((content ?? {}) as Record<string, Record<string, string>>).map(async ([page, fields]) => [page, Object.fromEntries(await Promise.all(Object.entries(fields).map(async ([key, value]) => {
    if (["image", "background"].includes(key) && value.startsWith("site-image:")) {
      const { data } = await sb.storage.from("site-images").createSignedUrl(value.slice(11), 3600);
      return [key, data?.signedUrl ?? ""];
    }
    return [key, value];
  })))])));
}

export const getFestData = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await admin();
  const [s, e] = await Promise.all([
    sb.from("fest_settings").select("*").eq("id", 1).single(),
    sb.from("events").select("*").order("sort_order"),
  ]);
  if (s.error || e.error) throw new Error("Could not load fest data");
  const resolveImage = async (value: string) => {
    if (!value.startsWith("site-image:")) return value;
    const { data } = await sb.storage.from("site-images").createSignedUrl(value.slice(11), 3600);
    return data?.signedUrl ?? "";
  };
  const resolvedContent = await resolvePageContent(sb, s.data.page_content);
  const events = await Promise.all(activeEvents(e.data).map(async (event) => ({ ...publicEvent(event), image_url: await resolveImage(event.image_url) })));
  return { settings: { ...s.data, page_content: resolvedContent }, events };
});

export const createRegistration = createServerFn({ method: "POST" })
  .validator((input: unknown) => registrationSchema.parse(input))
  .handler(async ({ data }) => {
    const { randomHex, randomRef, sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`reg:${await ip()}`, 15, 3600);
    const sb = await admin();
    const { data: ev } = await sb.from("events").select("*").eq("slug", data.event_slug).maybeSingle();
    if (!ev || ev.removed_at) throw new Error("Event not found");
    if (!ev.registration_open) throw new Error("Registrations for this event are closed");

    const count = 1 + data.members.length;
    const sizeErr = validateParticipantCount(ev, count);
    if (sizeErr) throw new Error(sizeErr);
    if (count > 1 && !data.team_name) throw new Error("Team name is required for team entries");
    if (ev.requires_gender && !data.gender) throw new Error("Please select a division");
    const usns = [data.usn, ...data.members.map((m) => m.usn).filter(Boolean)].map((u) => u!.toLowerCase());
    if (new Set(usns).size !== usns.length) throw new Error("Each participant must have a different USN");

    if (ev.capacity) {
      const { count: used } = await sb
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", ev.id)
        .neq("status", "CANCELLED");
      if ((used ?? 0) >= ev.capacity) throw new Error("This event is full");
    }

    const isFree = isFreeEvent(ev);
    const baseAmount = isFree ? 0 : calculateFee(ev, count); // server-side authoritative base fee
    const { validateCoupon, calculateDiscountedFee } = await import("@/lib/coupons");
    if (data.coupon_code && !validateCoupon(data.coupon_code)) {
      throw new Error("Invalid coupon code");
    }
    const { finalFee, discountAmount, appliedCoupon } = calculateDiscountedFee(baseAmount, data.coupon_code);
    const amount = finalFee;
    const token = randomHex(32);
    const ref = randomRef();
    const initialStatus = "PAYMENT_DUE";
    const { data: reg, error } = await sb
      .from("registrations")
      .insert({
        ref,
        event_id: ev.id,
        leader_name: data.leader_name,
        college: data.college,
        usn: data.usn.toUpperCase(),
        email: data.email.toLowerCase(),
        mobile: data.mobile,
        gender: ev.requires_gender ? data.gender ?? null : null,
        team_name: count > 1 ? data.team_name || null : null,
        participant_count: count,
        amount,
        status: initialStatus,
        access_token_hash: await sha256Hex(token),
      })
      .select("id, status, created_at")
      .single();
    if (error) {
      console.error("[createRegistration] Supabase insert failed:", {
        code: error.code,
        message: error.message,
        details: error.details,
      });
      if (error.code === "23505") {
        const msg = `${error.message || ""} ${error.details || ""}`.toLowerCase();
        if (msg.includes("registrations_unique_usn_event") || (msg.includes("event_id") && msg.includes("usn"))) {
          throw new Error("This USN is already registered for this event");
        }
        if (msg.includes("usn")) {
          throw new Error("This USN is already registered. If you are registering for a different event, please notify the fest coordinator.");
        }
        throw new Error("A registration with these details already exists");
      }
      throw new Error("Could not save registration. Please try again.");
    }
    if (data.members.length) {
      const { error: mErr } = await sb.from("team_members").insert(
        data.members.map((m, i) => ({
          registration_id: reg.id,
          position: i + 1,
          name: m.name,
          usn: m.usn ? m.usn.toUpperCase() : null,
          mobile: m.mobile || null,
          gender: m.gender ?? null,
        })),
      );
      if (mErr) {
        await sb.from("registrations").delete().eq("id", reg.id);
        throw new Error("Could not save team members. Please try again.");
      }
    }
    if (isFree) {
      await sb.from("audit_logs").insert({
        action: "FREE_EVENT_REGISTERED",
        entity: "registration",
        entity_id: reg.id,
        details: { ref, amount: 0, pending_verification: true },
      });
    } else if (appliedCoupon) {
      await sb.from("audit_logs").insert({
        action: "COUPON_APPLIED",
        entity: "registration",
        entity_id: reg.id,
        details: {
          ref,
          coupon_code: appliedCoupon.code,
          discount_percent: appliedCoupon.discountPercent,
          base_amount: baseAmount,
          discount_amount: discountAmount,
          final_amount: amount,
        },
      });
    }
    const sheets = await import("@/lib/google-sheets.server");
    const targetSheetId = ev.google_sheet_id || sheets.getMasterSpreadsheetId();
    if (targetSheetId) {
      try {
        const sheetReg = {
          ref,
          leader_name: data.leader_name,
          college: data.college,
          usn: data.usn.toUpperCase(),
          email: data.email.toLowerCase(),
          mobile: data.mobile,
          team_name: count > 1 ? data.team_name || null : null,
          participant_count: count,
          amount,
          status: reg.status,
          created_at: reg.created_at,
        };
        const teammates = data.members.map((m) => `${m.name}${m.usn ? ` (${m.usn.toUpperCase()})` : ""}`);
        await sheets.appendRegistrationRow(targetSheetId, ev.name, sheetReg, teammates);
        await sheets.recordInitialRegistration(targetSheetId, sheetReg, ev.slug, isFree);
      } catch (err) {
        console.error("Google Sheet sync failed for", ref, err);
        await sb
          .from("audit_logs")
          .insert({ action: "SHEET_SYNC_FAILED", entity: "registration", entity_id: reg.id, details: { error: String((err as Error)?.message ?? err).slice(0, 400) } })
          .then(
            () => undefined,
            () => undefined,
          );
      }
    }
    return { ref, token, amount };
  });

export const getRegistrationByToken = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).parse(input))
  .handler(async ({ data }) => {
    const { sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`view:${await ip()}`, 120, 600);
    const sb = await admin();
    const { data: reg } = await sb
      .from("registrations")
      .select("id, student_id_path, ref, leader_name, college, usn, email, mobile, gender, team_name, participant_count, amount, status, rejection_reason, created_at, events(*)")
      .eq("access_token_hash", await sha256Hex(data.token))
      .maybeSingle();
    if (!reg) return null;
    const [members, subs, ticket, settings] = await Promise.all([
      sb.from("team_members").select("position, name, usn, gender").eq("registration_id", reg.id).order("position"),
      sb.from("payment_submissions").select("utr, status, created_at, rejection_reason, screening_status, screening_reason").eq("registration_id", reg.id).order("created_at", { ascending: false }),
      reg.status === "APPROVED"
        ? sb.from("tickets").select("ticket_code, token, status, issued_at").eq("registration_id", reg.id).eq("status", "ACTIVE").maybeSingle()
        : Promise.resolve({ data: null }),
      sb.from("fest_settings").select("*").eq("id", 1).single(),
    ]);
    let checkedInAt: string | null = null;
    if (ticket.data) {
      const { data: t } = await sb.from("tickets").select("check_ins(checked_in_at)").eq("token", ticket.data.token).single();
      const ci = (t as { check_ins: { checked_in_at: string } | { checked_in_at: string }[] | null } | null)?.check_ins;
      checkedInAt = Array.isArray(ci) ? ci[0]?.checked_in_at ?? null : ci?.checked_in_at ?? null;
    }
    const { id: _id, student_id_path, ...safe } = reg;
    return {
      registration: safe,
      student_id_uploaded: Boolean(student_id_path),
      members: members.data ?? [],
      submissions: subs.data ?? [],
      ticket: ticket.data ? { ...ticket.data, checked_in_at: checkedInAt } : null,
      settings: settings.data ? { ...settings.data, page_content: await resolvePageContent(sb, settings.data.page_content) } : null,
    };
  });

export const applyCouponToRegistration = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        token: z.string().regex(/^[a-f0-9]{64}$/),
        coupon_code: z.string().trim().min(1).max(50),
      })
      .parse(input)
  )
  .handler(async ({ data }) => {
    const { sha256Hex } = await import("@/lib/server-utils");
    const { validateCoupon, calculateDiscountedFee } = await import("@/lib/coupons");
    await rateLimit(`apply_coupon:${await ip()}`, 20, 3600);
    const coupon = validateCoupon(data.coupon_code);
    if (!coupon) {
      throw new Error("Invalid coupon code");
    }

    const sb = await admin();
    const hash = await sha256Hex(data.token);
    const { data: reg, error } = await sb
      .from("registrations")
      .select("id, ref, amount, participant_count, status, events(*)")
      .eq("access_token_hash", hash)
      .maybeSingle();

    if (error || !reg) throw new Error("Registration not found");
    if (reg.status !== "PAYMENT_DUE" && reg.status !== "PAYMENT_REJECTED") {
      throw new Error("Coupon can only be applied to registrations awaiting payment");
    }

    const ev = reg.events as any;
    if (!ev) throw new Error("Event not found");
    if (isFreeEvent(ev)) throw new Error("Coupon cannot be applied to a free event");

    const baseAmount = calculateFee(ev, reg.participant_count);
    const { finalFee, discountAmount, appliedCoupon } = calculateDiscountedFee(baseAmount, coupon.code);

    if (reg.amount === finalFee) {
      return { success: true, amount: finalFee, alreadyApplied: true };
    }

    const { error: updateError } = await sb
      .from("registrations")
      .update({ amount: finalFee, updated_at: new Date().toISOString() })
      .eq("id", reg.id);

    if (updateError) throw new Error("Could not update registration fee");

    await sb.from("audit_logs").insert({
      action: "COUPON_APPLIED",
      entity: "registration",
      entity_id: reg.id,
      details: {
        ref: reg.ref,
        coupon_code: appliedCoupon!.code,
        discount_percent: appliedCoupon!.discountPercent,
        base_amount: baseAmount,
        discount_amount: discountAmount,
        final_amount: finalFee,
      },
    });

    return { success: true, amount: finalFee, discountAmount, coupon: appliedCoupon };
  });

export const lookupRegistration = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        ref: z.string().trim().toUpperCase().regex(/^REG-[A-Z0-9]{8}$/, "Enter a valid registration ID like REG-AB12CD34"),
        email: z.string().trim().toLowerCase().email(),
        mobile: z.string().trim().min(10).max(16),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { randomHex, sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`lookup:${await ip()}`, 8, 900);
    await rateLimit(`lookup-ref:${data.ref}`, 5, 900);
    const sb = await admin();
    const { data: reg } = await sb.from("registrations").select("id, mobile").eq("ref", data.ref).eq("email", data.email).maybeSingle();
    const digits = (s: string) => s.replace(/\D/g, "").slice(-10);
    if (!reg || digits(reg.mobile) !== digits(data.mobile)) {
      throw new Error("No registration matches those details");
    }
    // Issue a fresh private link; older links stop working.
    const token = randomHex(32);
    await sb.from("registrations").update({ access_token_hash: await sha256Hex(token) }).eq("id", reg.id);
    await sb.from("audit_logs").insert({ action: "ACCESS_LINK_REISSUED", entity: "registration", entity_id: reg.id });
    return { token };
  });

export const lookupAllRegistrations = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        usn: z.string().trim().min(3, "Enter a valid USN").max(30),
        email: z.string().trim().toLowerCase().email("Enter a valid email"),
        mobile: z.string().trim().min(10, "Enter a valid phone number").max(16),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { randomHex, sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`lookup-all:${await ip()}`, 8, 900);
    const cleanUsn = data.usn.toUpperCase();
    await rateLimit(`lookup-usn:${cleanUsn}`, 5, 900);
    const sb = await admin();

    const { data: regs, error } = await sb
      .from("registrations")
      .select("id, ref, amount, status, mobile, events(id, name, category, slug)")
      .ilike("usn", cleanUsn)
      .eq("email", data.email)
      .order("created_at", { ascending: false });

    if (error || !regs || regs.length === 0) {
      throw new Error("No registrations found matching those details");
    }

    const digits = (s: string) => s.replace(/\D/g, "").slice(-10);
    const matching = regs.filter((r) => digits(r.mobile) === digits(data.mobile));

    if (matching.length === 0) {
      throw new Error("No registrations found matching those details");
    }

    const results = await Promise.all(
      matching.map(async (r) => {
        const token = randomHex(32);
        await sb.from("registrations").update({ access_token_hash: await sha256Hex(token) }).eq("id", r.id);
        const ev = Array.isArray(r.events) ? r.events[0] : r.events;
        return {
          ref: r.ref,
          status: r.status,
          amount: r.amount,
          eventName: ev?.name ?? "Event",
          category: ev?.category ?? "EVENT",
          token,
        };
      }),
    );

    await sb.from("audit_logs").insert({
      action: "ACCESS_LINKS_REISSUED_BULK",
      entity: "registration",
      entity_id: cleanUsn,
      details: { count: results.length, refs: results.map((x) => x.ref) },
    });

    return { registrations: results };
  });

export const getWallOfFame = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await admin();
  const { data, error } = await sb
    .from("event_winners")
    .select("*")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    console.warn("Could not load wall of fame from DB:", error);
    return [];
  }

  const resolveImage = async (url: string) => {
    if (!url || !url.startsWith("site-image:")) return url;
    try {
      const { data: signed } = await sb.storage.from("site-images").createSignedUrl(url.slice(11), 3600);
      return signed?.signedUrl ?? url;
    } catch {
      return url;
    }
  };

  return Promise.all(
    (data ?? []).map(async (w) => ({
      ...w,
      display_photo_url: await resolveImage(w.photo_url),
    }))
  );
});

export const getDjHosts = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await admin();
  const { data, error } = await sb
    .from("dj_hosts")
    .select("*")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.warn("Could not load dj_hosts from DB:", error);
    return [];
  }

  const resolveImage = async (url: string) => {
    if (!url || !url.startsWith("site-image:")) return url;
    try {
      const { data: signed } = await sb.storage.from("site-images").createSignedUrl(url.slice(11), 3600);
      return signed?.signedUrl ?? url;
    } catch {
      return url;
    }
  };

  return Promise.all(
    (data ?? []).map(async (item) => {
      const rawBlocks = Array.isArray(item.story_blocks) ? (item.story_blocks as Array<{ id?: string; photo_url?: string; description?: string }>) : [];
      const resolvedBlocks = await Promise.all(
        rawBlocks.map(async (b) => ({
          id: b.id || Math.random().toString(36).slice(2),
          photo_url: b.photo_url || "",
          display_photo_url: await resolveImage(b.photo_url || ""),
          description: b.description || "",
        }))
      );

      return {
        ...item,
        display_card_photo_url: await resolveImage(item.card_photo_url),
        story_blocks: resolvedBlocks,
      };
    })
  );
});
