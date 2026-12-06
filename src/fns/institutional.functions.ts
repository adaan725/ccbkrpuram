import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireRole } from "@/fns/admin.functions";
import {
  attachmentByteLimit, detectAttachmentType, entryFields, entrySchema, institutionalSections,
  sectionSchema, type InstitutionalEntry,
} from "@/lib/institutional-sections";

const bucket = "institutional-content";
const sectionInput = z.object({ section: sectionSchema });
export const getInstitutionalContent = createServerFn({ method: "GET" })
  .validator(sectionInput)
  .handler(async ({ data: { section } }) => {
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data, error } = await sb.from("institutional_content").select("id, published")
      .eq("section", section).not("published", "is", null).order("updated_at", { ascending: false });
    if (error) throw new Error("Could not load this section.");
    return data.map(({ id, published }) => {
      const entry = entrySchema.parse(published);
      return {
        id,
        entry: {
          ...entry,
          attachments: entry.attachments.map(({ name, mime }, index) => ({
            name, mime, url: `/api/institutional-file/${id}/${index}`,
          })),
        },
      };
    });
  });

export const getInstitutionalDrafts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).validator(sectionInput)
  .handler(async ({ context, data: { section } }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data, error } = await sb.from("institutional_content").select("id, draft, published, updated_at")
      .eq("section", section).order("updated_at", { ascending: false });
    if (error) throw new Error("Could not load the section’s drafts.");
    const drafts = data.map(({ id, draft, published, updated_at }) => ({
      id, updatedAt: updated_at, draft: entrySchema.parse(draft), published: published !== null,
    }));
    const paths = drafts.flatMap(({ draft }) => draft.attachments.map(({ path }) => path));
    const signed = paths.length ? await sb.storage.from(bucket).createSignedUrls(paths, 900) : null;
    const urls = new Map(signed?.data?.map(({ path, signedUrl }) => [path, signedUrl]));
    return drafts.map((record) => ({
      ...record,
      preview: {
        ...record.draft,
        attachments: record.draft.attachments.map(({ path, name, mime }) => ({
          name, mime, url: urls.get(path) ?? "",
        })),
      },
    }));
  });

const saveRequest = z.object({
  section: sectionSchema,
  id: z.string().uuid().optional(),
  updatedAt: z.string().optional(),
  fields: entryFields,
  keepAttachments: z.array(z.string()).max(6),
  publish: z.boolean(),
});

export const saveInstitutionalEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: FormData) => {
    if (!(input instanceof FormData)) throw new Error("Invalid edit.");
    return input;
  })
  .handler(async ({ context, data }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const json = data.get("entry");
    if (typeof json !== "string") throw new Error("Missing entry.");
    const edit = saveRequest.parse(JSON.parse(json));
    if (!(institutionalSections[edit.section].topics as readonly string[]).includes(edit.fields.topic)) {
      throw new Error("Choose a topic in this section.");
    }

    const id = edit.id ?? crypto.randomUUID();
    let attachments: InstitutionalEntry["attachments"] = [];
    if (edit.id) {
      const { data: current, error } = await sb.from("institutional_content")
        .select("draft, updated_at").eq("id", id).eq("section", edit.section).maybeSingle();
      if (error || !current || current.updated_at !== edit.updatedAt) {
        throw new Error("This entry changed. Refresh the list and reopen it before saving.");
      }
      attachments = entrySchema.parse(current.draft).attachments.filter(({ path }) => edit.keepAttachments.includes(path));
    }

    const file = data.get("attachment");
    let uploadedPath: string | undefined;
    if (file instanceof File && file.size > 0) {
      if (file.size > attachmentByteLimit || attachments.length >= 6) {
        throw new Error("An entry can have up to six files, each no larger than 5 MB.");
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = detectAttachmentType(bytes);
      if (!mime || (file.type && file.type !== mime)) throw new Error("Choose a PDF, JPG, PNG, or WebP file.");
      const extension = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[mime];
      const path = `${edit.section}/${id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await sb.storage.from(bucket).upload(path, bytes, { contentType: mime });
      if (error) throw new Error("Could not upload the attachment.");
      uploadedPath = path;
      attachments.push({ path, mime, name: file.name.slice(0, 180) });
    }

    const draft = { ...edit.fields, attachments };
    const changes = {
      draft, updated_at: new Date().toISOString(),
      ...(edit.publish ? { published: draft } : {}),
    };
    const result = edit.id
      ? await sb.from("institutional_content").update(changes).eq("section", edit.section)
        .eq("id", id).eq("updated_at", edit.updatedAt!).select("id").maybeSingle()
      : await sb.from("institutional_content").insert({ id, section: edit.section, ...changes }).select("id").single();
    if (result.error || !result.data) {
      // A transport error can mean the write committed. Keep the private object unless
      // we know the conditional update matched no rows.
      if (uploadedPath && !result.error) await sb.storage.from(bucket).remove([uploadedPath]);
      throw new Error("Could not save this entry. Refresh the list before retrying.");
    }
    return { id };
  });

export const unpublishInstitutionalEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(sectionInput.extend({ id: z.string().uuid(), updatedAt: z.string() }))
  .handler(async ({ context, data }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: saved, error } = await sb.from("institutional_content")
      .update({ published: null, updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("section", data.section).eq("updated_at", data.updatedAt).select("id").maybeSingle();
    if (error || !saved) throw new Error("Could not unpublish this entry. Refresh the list before retrying.");
    return { id: saved.id };
  });
