import { describe, expect, it } from "vitest";
import { utils } from "xlsx";
import { buildEventWorkbook, type SheetRow } from "@/lib/event-sheets";
import { validateStudentId, MAX_PROOF_BYTES } from "@/lib/registration-schema";
const row: SheetRow = { event_id: "chess", ref: "REG-12345678", leader_name: "Test Student", college: "Test College", usn: "TEST123", email: "test@example.com", mobile: "9876543210", team_name: null, participant_count: 1, amount: 200, status: "PAYMENT_PENDING", created_at: "2026-10-24" };
describe("event registration sheets", () => {
  it("gives every event a separate worksheet without mixing registrations", () => {
    const book = buildEventWorkbook([{ id: "chess", name: "Chess" }, { id: "singing", name: "Solo Singing" }], [row]);
    expect(book.SheetNames).toEqual(["Chess", "Solo Singing"]);
    expect(utils.sheet_to_json(book.Sheets["Chess"] ?? {})).toHaveLength(1);
    expect(utils.sheet_to_json(book.Sheets["Solo Singing"] ?? {})).toHaveLength(0);
  });
  it("retains distinct events when Excel sheet names collide", () => {
    expect(buildEventWorkbook([{ id: "1", name: "Art/Design" }, { id: "2", name: "Art:Design" }], []).SheetNames).toEqual(["Art Design", "Art Design (2)"]);
  });
});
describe("student ID JPG uploads", () => {
  it("accepts JPG student ID and rejects PNG or disguised files", () => {
    expect(validateStudentId(new Uint8Array([255,216,255]), 3, "image/jpeg")).toBeNull();
    expect(validateStudentId(new Uint8Array([137,80,78,71,0,0,0,0]), 8, "image/png")).toBe("Student ID must be a JPG image");
    expect(validateStudentId(new Uint8Array([0,0,0]), 3, "image/jpeg")).toBe("Student ID must be a JPG image");
  });
  it("rejects student ID files larger than 5 MB", () => {
    expect(validateStudentId(new Uint8Array([255,216,255]), MAX_PROOF_BYTES + 1, "image/jpeg")).toBe("Student ID must be 5 MB or smaller");
  });
});
