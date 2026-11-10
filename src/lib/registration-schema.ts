import { z } from "zod";

const name = z.string().trim().min(2, "Enter a full name").max(100);
const usn = z
  .string()
  .trim()
  .min(3, "Enter a valid USN / register number")
  .max(30)
  .regex(/^[A-Za-z0-9\-/]+$/, "Only letters, numbers, - and /");
const mobile = z
  .string()
  .trim()
  .regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");
const gender = z.enum(["MALE", "FEMALE"]).optional();

export const memberSchema = z.object({
  name,
  usn: usn.optional().or(z.literal("")),
  mobile: mobile.optional().or(z.literal("")),
  gender,
});

export const registrationSchema = z.object({
  event_slug: z.string().min(1).max(60),
  leader_name: name,
  college: z.string().trim().min(2, "Enter your college name").max(150),
  usn,
  email: z.string().trim().email("Enter a valid email").max(255),
  mobile,
  gender,
  team_name: z.string().trim().max(60).optional().or(z.literal("")),
  coupon_code: z.string().trim().max(50).optional().or(z.literal("")),
  members: z.array(memberSchema).max(20),
  agree: z.literal(true, { errorMap: () => ({ message: "You must accept the rules and payment terms" }) }),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;

export const utrSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{8,30}$/, "UTR / transaction reference must be 8–30 letters or numbers");

export const ALLOWED_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export function validateStudentId(bytes: Uint8Array, size: number, mime: string): string | null {
  if (size > MAX_PROOF_BYTES) return "Student ID must be 5 MB or smaller";
  if (mime !== "image/jpeg" || sniffImageType(bytes) !== "image/jpeg") return "Student ID must be a JPG image";
  return null;
}

/** Inspect file magic bytes; returns detected mime or null. */
export function sniffImageType(bytes: Uint8Array): (typeof ALLOWED_PROOF_TYPES)[number] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  )
    return "image/webp";
  return null;
}

/** Extract the opaque ticket token from scanned QR text (raw token or URL ending with it). */
export function extractTicketToken(text: string): string {
  const t = text.trim();
  const m = t.match(/([a-f0-9]{64})\s*$/i);
  if (m?.[1]) return m[1].toLowerCase();
  return t.toUpperCase();
}
