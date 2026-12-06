import { createServerFn } from "@tanstack/react-start";
import { activeEvents } from "@/lib/event-editor";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const FALLBACK_FEST_DATA = {
  settings: {
    fest_name: "INARA 2026",
    logo_url: null as string | null,
    tagline: "POWER TO CREATE",
    college_name: "Cambridge College",
    organizer: "Cambridge College",
    venue: "Cambridge College, KR Puram, Bengaluru",
    contact_email: "",
    contact_phone: "",
    page_content: {} as Record<string, Record<string, string>>,
  },
  events: [] as Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    description: string;
    image_url: string;
  }>,
};

async function resolvePageContent(sb: Awaited<ReturnType<typeof admin>>, content: unknown) {
  return Object.fromEntries(
    await Promise.all(
      Object.entries((content ?? {}) as Record<string, Record<string, string>>).map(async ([page, fields]) => [
        page,
        Object.fromEntries(
          await Promise.all(
            Object.entries(fields).map(async ([key, value]) => {
              if (["image", "background"].includes(key) && value.startsWith("site-image:")) {
                const { data } = await sb.storage.from("site-images").createSignedUrl(value.slice(11), 3600);
                return [key, data?.signedUrl ?? ""];
              }
              return [key, value];
            }),
          ),
        ),
      ]),
    ),
  );
}

export const getFestData = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sb = await admin();
    const [s, e] = await Promise.all([
      sb
        .from("fest_settings")
        .select("fest_name, logo_url, tagline, college_name, organizer, venue, contact_email, contact_phone, page_content")
        .eq("id", 1)
        .single(),
      sb.from("events").select("id, slug, name, category, description, image_url, removed_at").order("sort_order"),
    ]);
    if (s.error || e.error) throw new Error("Could not load fest data");
    const resolveImage = async (value: string) => {
      if (!value.startsWith("site-image:")) return value;
      const { data } = await sb.storage.from("site-images").createSignedUrl(value.slice(11), 3600);
      return data?.signedUrl ?? "";
    };
    const { page_content, ...settings } = s.data;
    const content = page_content as Record<string, Record<string, string>> | null;
    const resolvedContent = await resolvePageContent(sb, {
      home: Object.fromEntries(
        Object.entries(content?.["home"] ?? {}).filter(([key]) =>
          ["title", "background", "about_heading", "committee_heading"].includes(key),
        ),
      ),
      events: Object.fromEntries(Object.entries(content?.["events"] ?? {}).filter(([key]) => key === "image")),
    });
    const events = await Promise.all(
      activeEvents(e.data).map(async ({ id, slug, name, category, description, image_url }) => ({
        id,
        slug,
        name,
        category,
        description,
        image_url: await resolveImage(image_url),
      })),
    );
    return { settings: { ...settings, page_content: resolvedContent }, events };
  } catch (err) {
    console.warn("Could not load fest data from DB, using fallback:", err);
    return FALLBACK_FEST_DATA;
  }
});

export const getWallOfFame = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sb = await admin();
    const { data, error } = await sb
      .from("event_winners")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Could not load wall of fame from DB:", error);
      return [];
    }

    const resolveImage = async (url: string) => {
      if (!url || !url.startsWith("site-image:")) return url;
      try {
        const { data: signed } = await sb.storage.from("site-images").createSignedUrl(url.slice(11), 3600);
        return signed?.signedUrl ?? url;
      } catch {
        return url;
      }
    };

    return Promise.all(
      (data ?? []).map(async (w) => ({
        ...w,
        display_photo_url: await resolveImage(w.photo_url),
      })),
    );
  } catch (err) {
    console.warn("Could not load wall of fame from DB:", err);
    return [];
  }
});

export const getDjHosts = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sb = await admin();
    const { data, error } = await sb
      .from("dj_hosts")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      console.warn("Could not load dj_hosts from DB:", error);
      return [];
    }

    const resolveImage = async (url: string) => {
      if (!url || !url.startsWith("site-image:")) return url;
      try {
        const { data: signed } = await sb.storage.from("site-images").createSignedUrl(url.slice(11), 3600);
        return signed?.signedUrl ?? url;
      } catch {
        return url;
      }
    };

    return Promise.all(
      (data ?? []).map(async (item) => {
        const rawBlocks = Array.isArray(item.story_blocks)
          ? (item.story_blocks as Array<{ id?: string; photo_url?: string; description?: string }>)
          : [];
        const resolvedBlocks = await Promise.all(
          rawBlocks.map(async (b) => ({
            id: b.id || Math.random().toString(36).slice(2),
            photo_url: b.photo_url || "",
            display_photo_url: await resolveImage(b.photo_url || ""),
            description: b.description || "",
          })),
        );

        return {
          ...item,
          display_card_photo_url: await resolveImage(item.card_photo_url),
          story_blocks: resolvedBlocks,
        };
      }),
    );
  } catch (err) {
    console.warn("Could not load dj_hosts from DB:", err);
    return [];
  }
});
