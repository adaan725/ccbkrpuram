import { describe, expect, it } from "vitest";
import { publicEvent, whatsappInviteSchema } from "@/lib/event-whatsapp";

describe("event WhatsApp groups", () => {
  it("accepts WhatsApp invites and an empty value for removal, rejecting other destinations", () => {
    expect(whatsappInviteSchema.parse(" https://chat.whatsapp.com/ExampleInvite123?mode=ac_t ")).toBe("https://chat.whatsapp.com/ExampleInvite123?mode=ac_t");
    expect(whatsappInviteSchema.parse("")).toBe("");
    for (const value of ["javascript:alert(1)", "https://example.com/group", "https://chat.whatsapp.com.evil.com/token", "https://chat.whatsapp.com/", "https://user@chat.whatsapp.com/token"]) {
      expect(whatsappInviteSchema.safeParse(value).success).toBe(false);
    }
  });
  it("keeps every event's invite out of the public pre-registration catalogue", () => {
    expect(publicEvent({ id: "singing", name: "Solo Singing", google_sheet_id: "private-sheet", whatsapp_group_url: "https://chat.whatsapp.com/Singing123" })).toEqual({ id: "singing", name: "Solo Singing" });
  });
});