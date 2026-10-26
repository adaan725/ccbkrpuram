import { describe, expect, it, vi } from "vitest";
import { assertCommitteeAdmin, committeeMemberSchema, committeePhotoType } from "@/lib/committee";

describe("core committee", () => {
  it("allows admins to edit committee members", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(assertCommitteeAdmin({ rpc }, "admin-id")).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: "admin-id", _role: "admin" });
  });
  it("rejects committee changes by non-admins", async () => {
    await expect(assertCommitteeAdmin({ rpc: vi.fn().mockResolvedValue({ data: false, error: null }) }, "volunteer-id")).rejects.toThrow("Only admins");
  });
  it("preserves editable placeholder details", () => {
    expect(committeeMemberSchema.parse({ name: "[Member name]", designation: "[Designation]", contact: "[Contact details]", sort_order: 1 })).toEqual({ name: "[Member name]", designation: "[Designation]", contact: "[Contact details]", sort_order: 1 });
  });
  it("validates image content rather than trusting a filename", () => {
    expect(committeePhotoType(new Uint8Array([255, 216, 255, 0]))).toBe("image/jpeg");
    expect(() => committeePhotoType(new TextEncoder().encode("<svg onload='alert(1)'>"))).toThrow();
  });
});