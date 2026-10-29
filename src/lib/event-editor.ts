import { z } from "zod";
import { imageSchema } from "./page-content";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const eventFieldsSchema = z.object({
  name: z.string().trim().min(2, "Event name must be at least 2 characters").max(80),
  category: z.enum(["CULTURAL", "ART", "MANAGEMENT", "TECHNICAL", "SPORTS"]),
  description: z.string().trim().max(500),
  instructions: z.string().trim().max(1000),
  min_participants: z.number().int().min(1).max(50),
  max_participants: z.number().int().min(1).max(50),
  fee_amount: z.number().int().min(0).max(100000),
  fee_unit: z.enum(["PER_PERSON", "PER_TEAM"]),
  payment_required: z.boolean().default(true),
  registration_open: z.boolean(),
  requires_gender: z.boolean(),
  needs_confirmation: z.boolean(),
  multi_day: z.boolean().default(false),
  capacity: z.number().int().min(1).max(10000).nullable(),
  coordinator_name: z.string().trim().max(80).default(""),
  coordinator_contact: z.string().trim().max(120).default(""),
  rules: z.string().trim().max(4000).default(""),
  image_url: imageSchema.default(""),
});

export const eventCreateSchema = eventFieldsSchema
  .extend({
    slug: z.string().trim().default(""),
  })
  .transform((data) => ({
    ...data,
    slug: slugify(data.slug || data.name),
  }))
  .refine((v) => v.slug.length >= 2, {
    message: "Event address (slug) must be at least 2 characters",
    path: ["slug"],
  })
  .refine((v) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug), {
    message: "Use lowercase letters, numbers and hyphens",
    path: ["slug"],
  })
  .refine((v) => v.max_participants >= v.min_participants, {
    message: "Max must be ≥ min",
    path: ["max_participants"],
  });

export const eventEditSchema = eventFieldsSchema
  .extend({ id: z.string().uuid() })
  .refine((v) => v.max_participants >= v.min_participants, {
    message: "Max must be ≥ min",
    path: ["max_participants"],
  });

export function activeEvents<T extends { removed_at?: string | null }>(events: T[]) {
  return events.filter((e) => !e.removed_at);
}
