import { z } from "zod";

export const committeeMemberSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  designation: z.string().trim().min(1).max(160),
  contact: z.string().trim().max(240),
  sort_order: z.number().int().min(0).max(999),
});

export type CommitteeMember = z.infer<typeof committeeMemberSchema> & { id: string; photo_url: string };

export function committeePhotoType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  throw new Error("Choose a JPG, PNG or WebP photo");
}

export async function assertCommitteeAdmin(client: { rpc: (name: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: unknown; error: unknown }> }, userId: string) {
  const { data, error } = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Only admins can edit the core committee");
}