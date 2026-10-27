import { z } from "zod";
import { imageSchema } from "./page-content";

export const eventFieldsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(["CULTURAL", "ART", "MANAGEMENT", "TECHNICAL", "SPORTS"]),
  description: z.string().trim().max(500), instructions: z.string().trim().max(1000),
  min_participants: z.number().int().min(1).max(50), max_participants: z.number().int().min(1).max(50),
  fee_amount: z.number().int().min(0).max(100000), fee_unit: z.enum(["PER_PERSON", "PER_TEAM"]),
  registration_open: z.boolean(), requires_gender: z.boolean(), needs_confirmation: z.boolean(),
  multi_day: z.boolean().default(false), capacity: z.number().int().min(1).max(10000).nullable(),
  coordinator_name: z.string().trim().max(80).default(""), coordinator_contact: z.string().trim().max(120).default(""),
  rules: z.string().trim().max(4000).default(""), image_url: imageSchema.default(""),
});
export const eventCreateSchema = eventFieldsSchema.extend({ slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens").max(100) }).refine((v) => v.max_participants >= v.min_participants, "Max must be ≥ min");
export const eventEditSchema = eventFieldsSchema.extend({ id: z.string().uuid() }).refine((v) => v.max_participants >= v.min_participants, "Max must be ≥ min");
export function activeEvents<T extends { removed_at?: string | null }>(events: T[]) { return events.filter((e) => !e.removed_at); }