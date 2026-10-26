import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertCommitteeAdmin, committeeMemberSchema, committeePhotoType } from "@/lib/committee";
import type { Database } from "@/integrations/supabase/types";

export const getCommittee = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Committee temporarily unavailable");
  const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  } } });
  const { data, error } = await client.from("core_committee").select("id,name,designation,contact,photo_url,sort_order").order("sort_order").order("id");
  if (error) throw new Error("Could not load core committee");
  return Promise.all((data ?? []).map(async (member) => {
    if (!member.photo_url.startsWith(`${member.id}/`)) return { ...member, photo_url: "" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const signed = await supabaseAdmin.storage.from("committee-photos").createSignedUrl(member.photo_url, 3600);
    return { ...member, photo_url: signed.data?.signedUrl ?? "" };
  }));
});

export const saveCommitteeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => committeeMemberSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCommitteeAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...fields } = data;
    const result = data.id
      ? await supabaseAdmin.from("core_committee").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", data.id).select("id").single()
      : await supabaseAdmin.from("core_committee").insert(fields).select("id").single();
    if (result.error) throw new Error("Could not save committee member");
    await supabaseAdmin.from("audit_logs").insert({ actor: context.userId, action: "COMMITTEE_SAVED", entity: "core_committee", entity_id: result.data.id });
    return result.data;
  });

export const removeCommitteeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertCommitteeAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member, error } = await supabaseAdmin.from("core_committee").delete().eq("id", data.id).select("photo_url").single();
    if (error) throw new Error("Could not remove committee member");
    if (member.photo_url) await supabaseAdmin.storage.from("committee-photos").remove([member.photo_url]);
    await supabaseAdmin.from("audit_logs").insert({ actor: context.userId, action: "COMMITTEE_REMOVED", entity: "core_committee", entity_id: data.id });
    return { ok: true };
  });

export const uploadCommitteePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: FormData) => input)
  .handler(async ({ data, context }) => {
    await assertCommitteeAdmin(context.supabase, context.userId);
    const id = z.string().uuid().parse(data.get("id"));
    const file = data.get("photo");
    if (!(file instanceof File) || file.size === 0 || file.size > 2 * 1024 * 1024) throw new Error("Choose a photo smaller than 2 MB");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = committeePhotoType(bytes);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member, error: missing } = await supabaseAdmin.from("core_committee").select("photo_url").eq("id", id).single();
    if (missing) throw new Error("Member not found");
    const path = `${id}/${crypto.randomUUID()}`;
    const { error } = await supabaseAdmin.storage.from("committee-photos").upload(path, bytes, { contentType });
    if (error) throw new Error("Could not upload photo");
    const { error: saveError } = await supabaseAdmin.from("core_committee").update({ photo_url: path, updated_at: new Date().toISOString() }).eq("id", id);
    if (saveError) {
      await supabaseAdmin.storage.from("committee-photos").remove([path]);
      throw new Error("Could not save photo");
    }
    if (member.photo_url) await supabaseAdmin.storage.from("committee-photos").remove([member.photo_url]);
    await supabaseAdmin.from("audit_logs").insert({ actor: context.userId, action: "COMMITTEE_PHOTO_UPDATED", entity: "core_committee", entity_id: id });
    return { ok: true };
  });