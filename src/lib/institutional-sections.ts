import { z } from "zod";

export const institutionalSections = {
  "international-conference": {
    title: "International Conference",
    description: "Conference themes, speakers, proceedings and reports from Cambridge College.",
    topics: ["About the Conference", "Conference Themes and Objectives", "Conference Brochures", "Keynote Speakers and Resource Persons", "Call for Papers", "Conference Proceedings", "Previous Conferences", "Conference Reports and Photographs"],
  },
  journal: {
    title: "Journal",
    description: "Cambridge College’s academic journal, editorial policies, issues and published research.",
    topics: ["About the Journal", "Aim and Scope", "Editorial Board", "ISSN Details", "Publication Ethics", "Author Guidelines", "Peer Review Process", "Call for Papers", "Current Issue", "Previous Issues and Archives", "Published Research Papers and Articles", "Contact Information"],
  },
  newsletter: {
    title: "Newsletter",
    description: "Browse institutional newsletters and their academic year archives.",
    topics: ["About the Newsletter", "Latest Edition", "Previous Editions"],
  },
  "value-added-courses": {
    title: "Value Added Courses",
    description: "Explore Cambridge College’s value added courses, learning outcomes and certifications.",
    topics: ["About Value Added Courses", "Department-wise Courses", "Course Objectives", "Course Duration", "Learning Outcomes", "Resource Persons and Industry Partners", "Course Reports", "Certification Details", "Course Archives"],
  },
  fest: {
    title: "Fest",
    description: "Explore Cambridge College’s institutional fest editions, event highlights, winners and galleries.",
    topics: ["About the Fest", "Previous Editions", "Cultural and Technical Events", "Event Highlights", "Winners and Achievements", "Wall of Fame", "Photo and Video Galleries", "Event Reports"],
  },
} as const;

export const sectionNames = ["international-conference", "journal", "newsletter", "value-added-courses", "fest"] as const;
export const sectionSchema = z.enum(sectionNames);
export type InstitutionalSection = z.infer<typeof sectionSchema>;

const attachmentSchema = z.object({
  name: z.string(),
  path: z.string(),
  mime: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
});

const textField = (max: number) => z.string().trim().max(max);

export const entryFields = z.object({
  topic: textField(100),
  title: textField(180).min(1, "Enter a title"),
  body: textField(25000),
  year: z.string().trim().regex(/^(?:19|20)\d{2}(?:[–-](?:19|20)\d{2})?$/, "Use YYYY or YYYY–YYYY").or(z.literal("")),
  department: textField(100),
  volume: textField(40),
  issue: textField(40),
  edition: textField(80),
  video: z.string().trim().max(500).url().refine((url) => url.startsWith("https://"), "Use an HTTPS link").or(z.literal("")),
});
export const entrySchema = entryFields.extend({ attachments: z.array(attachmentSchema).max(6) });
export type EntryFields = z.infer<typeof entryFields>;
export type InstitutionalEntry = z.infer<typeof entrySchema>;
export type EntryAttachment = z.infer<typeof attachmentSchema>;
export type DisplayEntry = Omit<InstitutionalEntry, "attachments"> & {
  attachments: Array<Omit<EntryAttachment, "path"> & { url: string }>;
};
export const allowedAttachmentTypes = "application/pdf,image/jpeg,image/png,image/webp";
export const attachmentByteLimit = 5 * 1024 * 1024;

export function detectAttachmentType(bytes: Uint8Array): EntryAttachment["mime"] | undefined {
  const startsWith = (...signature: number[]) => signature.every((value, index) => bytes[index] === value);
  if (startsWith(37, 80, 68, 70, 45)) return "application/pdf";
  if (startsWith(255, 216, 255)) return "image/jpeg";
  if (startsWith(137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
  if (startsWith(82, 73, 70, 70) && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) return "image/webp";
  return undefined;
}
