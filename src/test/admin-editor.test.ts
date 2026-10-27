import { describe, expect, it } from "vitest";
import { activeEvents, eventCreateSchema } from "@/lib/event-editor";
import { pageSaveSchema } from "@/lib/page-content";

describe("admin content boundaries", () => {
  it("allows text and images but rejects layout and operational rule fields", () => {
    expect(pageSaveSchema.safeParse({ page: "home", fields: { about: "Official description", background: "https://example.com/photo.jpg" } }).success).toBe(true);
    for (const key of ["layout", "fee_amount", "auto_confirm_payments", "role"]) expect(pageSaveSchema.safeParse({ page: "home", fields: { [key]: "changed" } }).success).toBe(false);
  });
  it("removes events from the catalogue without removing their stored records", () => {
    const records = [{ id: "debate", removed_at: null }, { id: "old", removed_at: "2026-10-27" }];
    expect(activeEvents(records).map((e) => e.id)).toEqual(["debate"]);
    expect(records).toHaveLength(2);
  });
  it("validates event creation with fees and coherent participant limits", () => {
    const fields = { slug: "new-debate", name: "New Debate", category: "MANAGEMENT", description: "", instructions: "", min_participants: 1, max_participants: 1, fee_amount: 200, fee_unit: "PER_PERSON", registration_open: true, requires_gender: false, needs_confirmation: false, capacity: null };
    expect(eventCreateSchema.parse(fields).fee_amount).toBe(200);
    expect(eventCreateSchema.safeParse({ ...fields, min_participants: 2 }).success).toBe(false);
  });
});