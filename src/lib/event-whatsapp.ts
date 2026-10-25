import { z } from "zod";

export const whatsappInviteSchema = z.string().trim().max(500).refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "chat.whatsapp.com" &&
      !url.username && !url.password && !url.port && !url.hash && /^\/[A-Za-z0-9]+$/.test(url.pathname);
  } catch { return false; }
}, "Enter a WhatsApp group invite link beginning with https://chat.whatsapp.com/");

/** Invite links and internal sheet identifiers are not part of the public catalogue. */
export function publicEvent<T extends { google_sheet_id: unknown; whatsapp_group_url: unknown }>(event: T) {
  const { google_sheet_id: _sheet, whatsapp_group_url: _invite, ...safe } = event;
  return safe;
}