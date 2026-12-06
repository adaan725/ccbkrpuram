import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { staffEmail, normalizeStaffId } from "@/lib/staff-id";
import { EntryContent } from "@/components/institutional-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getInstitutionalDrafts, saveInstitutionalEntry, unpublishInstitutionalEntry,
} from "@/fns/institutional.functions";
import {
  allowedAttachmentTypes, attachmentByteLimit, entryFields, institutionalSections, sectionNames,
  type EntryAttachment, type EntryFields, type InstitutionalSection,
} from "@/lib/institutional-sections";

type Draft = Awaited<ReturnType<typeof getInstitutionalDrafts>>[number];

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Institutional content | Cambridge College" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Admin,
});

function Admin() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const fields = new FormData(event.currentTarget);
    const id = String(fields.get("id") ?? "").trim();
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: id.includes("@") ? id : staffEmail(normalizeStaffId(id)),
        password: String(fields.get("password") ?? ""),
      });
      if (error) setMessage("The admin ID or password was not recognised.");
    } catch {
      setMessage("The sign-in service is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage("Could not sign out. Try again.");
      return;
    }
    queryClient.removeQueries({ queryKey: ["institutional-drafts"] });
    setMessage("");
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <h1 className="home-heading text-2xl font-bold sm:text-3xl">Institutional content</h1>
        <div className="flex items-center gap-4">
          <Link to="/" className="text-sm text-primary">View website</Link>
          {user && <Button type="button" variant="outline" onClick={() => void signOut()}>Sign out</Button>}
        </div>
      </header>
      {message && <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>}
      {user === undefined && <p className="mt-6" role="status">Checking sign-in…</p>}
      {user === null && (
        <form onSubmit={(event) => void signIn(event)} className="mt-6 max-w-md space-y-4 rounded-xl border border-border bg-card p-5">
          <label className="block space-y-2 text-sm font-semibold">Admin ID or email
            <Input name="id" autoComplete="username" required />
          </label>
          <label className="block space-y-2 text-sm font-semibold">Password
            <Input name="password" autoComplete="current-password" type="password" required />
          </label>
          <Button disabled={busy} type="submit">{busy ? "Signing in…" : "Sign in"}</Button>
        </form>
      )}
      {user && <Dashboard key={user} user={user} />}
    </main>
  );
}

function Dashboard({ user }: { user: string }) {
  const [section, setSection] = useState<InstitutionalSection>(sectionNames[0]);
  return (
    <>
      <nav aria-label="Manage sections" className="my-6 flex flex-wrap gap-2">
        {sectionNames.map((name) => (
          <Button key={name} type="button" variant={section === name ? "default" : "outline"}
            aria-pressed={section === name} onClick={() => setSection(name)}>
            {institutionalSections[name].title}
          </Button>
        ))}
      </nav>
      <SectionEditor key={section} section={section} user={user} />
    </>
  );
}

function SectionEditor({ section, user }: { section: InstitutionalSection; user: string }) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const drafts = useQuery({
    queryKey: ["institutional-drafts", user, section],
    queryFn: () => getInstitutionalDrafts({ data: { section } }),
    retry: false,
  });
  const record = drafts.data?.find(({ id }) => id === selected);
  const years = [...new Set(drafts.data?.map(({ draft }) => draft.year).filter(Boolean))].sort().reverse();

  async function refresh(message: string) {
    await Promise.all([
      drafts.refetch(),
      queryClient.invalidateQueries({ queryKey: ["institutional", section] }),
    ]);
    setStatus(message);
  }

  async function unpublish() {
    if (!record) return;
    setBusy(true);
    setStatus("");
    try {
      await unpublishInstitutionalEntry({ data: { section, id: record.id, updatedAt: record.updatedAt } });
      await refresh("Entry unpublished. Its draft is still available.");
    } catch {
      setStatus("Could not unpublish this entry. Refresh the list before trying again.");
    } finally {
      setBusy(false);
    }
  }

  if (drafts.isPending) return <p role="status">Loading section…</p>;
  if (drafts.isError && !drafts.data) return (
    <div>
      <p role="alert">This section could not be loaded. An administrator account and the institutional content migration are required.</p>
      <Button className="mt-4" variant="outline" onClick={() => void drafts.refetch()}>Retry</Button>
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <aside className="min-w-0">
        <h2 className="mb-3 text-lg font-bold">{institutionalSections[section].title} entries</h2>
        <Button variant="outline" aria-pressed={!record} onClick={() => setSelected("")}>New entry</Button>
        <Button className="ml-2" variant="ghost" onClick={() => void drafts.refetch()}>Refresh list</Button>
        {!!years.length && (
          <label className="mt-4 block text-sm">Academic year
            <select className="mt-1 block w-full rounded-md border border-border bg-background p-2"
              value={year} onChange={(event) => setYear(event.target.value)}>
              <option value="">All years</option>
              {years.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        )}
        <ul className="mt-4 space-y-2">
          {drafts.data?.filter(({ draft }) => !year || draft.year === year).map(({ id, draft, published }) => (
            <li key={id}>
              <button type="button" aria-pressed={selected === id} onClick={() => { setSelected(id); setStatus(""); }}
                className="w-full break-words rounded-lg border border-border px-3 py-2 text-left hover:border-primary aria-pressed:border-primary">
                <span className="block font-semibold">{draft.title}</span>
                <span className="text-xs text-muted-foreground">{published ? "Published" : "Draft"}{draft.year && ` · ${draft.year}`}</span>
              </button>
            </li>
          ))}
        </ul>
        {drafts.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No entries in this section yet.</p>}
      </aside>
      <div className="min-w-0">
        {status && <p role="status" className="mb-4 text-sm">{status}</p>}
        <EntryEditor
          key={record ? `${record.id}:${record.updatedAt}` : "new"}
          section={section} record={record} unpublishing={busy} onUnpublish={() => void unpublish()}
          onSave={async (id, published) => {
            setYear("");
            setSelected(id);
            await refresh(published ? "Entry published." : "Draft saved.");
          }}
        />
      </div>
    </div>
  );
}

function EntryEditor({ section, record, onSave, onUnpublish, unpublishing }: {
  section: InstitutionalSection;
  record: Draft | undefined;
  onSave: (id: string, published: boolean) => Promise<void>;
  onUnpublish: () => void;
  unpublishing: boolean;
}) {
  const topics = institutionalSections[section].topics;
  const [fields, setFields] = useState<EntryFields>(record?.draft ?? {
    topic: topics[0], title: "", body: "", year: "", department: "", volume: "", issue: "", edition: "", video: "",
  });
  const [keep, setKeep] = useState(record?.draft.attachments.map(({ path }) => path) ?? []);
  const [file, setFile] = useState<File>();
  const [fileUrl, setFileUrl] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file || !preview) {
      setFileUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, preview]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const publish = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
    setError("");
    const valid = entryFields.safeParse(fields);
    if (!valid.success) {
      setError(valid.error.issues[0]?.message ?? "Check the entry fields.");
      return;
    }
    if (file && (file.size > attachmentByteLimit || keep.length >= 6)) {
      setError("An entry can have up to six files, each no larger than 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const data = new FormData();
      data.set("entry", JSON.stringify({
        section, fields: valid.data, keepAttachments: keep, publish, id: record?.id, updatedAt: record?.updatedAt,
      }));
      if (file) data.set("attachment", file);
      const { id } = await saveInstitutionalEntry({ data });
      await onSave(id, publish);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the entry.");
    } finally {
      setBusy(false);
    }
  }

  const attachments = (record?.preview.attachments ?? []).filter((_file, index) =>
    keep.includes(record?.draft.attachments[index]?.path ?? ""),
  );
  if (file && fileUrl) attachments.push({ name: file.name, mime: file.type as EntryAttachment["mime"], url: fileUrl });

  const input = (name: keyof EntryFields, label: string, type = "text") => (
    <label className="block min-w-0 space-y-1 text-sm font-medium" key={name}>{label}
      <Input type={type} value={fields[name]} required={name === "title"}
        onChange={(event) => setFields({ ...fields, [name]: event.target.value })} />
    </label>
  );

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="text-xl font-bold">{record ? "Edit entry" : "New entry"}</h2>
      {record?.published && <p className="text-sm text-muted-foreground">Draft edits go live when you publish.</p>}
      <label className="block space-y-1 text-sm font-medium">Topic
        <select className="block w-full rounded-md border border-border bg-background p-2" value={fields.topic}
          onChange={(event) => setFields({ ...fields, topic: event.target.value })}>
          {topics.map((topic) => <option key={topic}>{topic}</option>)}
        </select>
      </label>
      {input("title", "Title")}
      <label className="block space-y-1 text-sm font-medium">Content
        <Textarea rows={7} value={fields.body} onChange={(event) => setFields({ ...fields, body: event.target.value })} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("year", "Academic year (YYYY or YYYY–YYYY)")}
        {section === "value-added-courses" && input("department", "Department")}
        {section === "journal" && <>{input("volume", "Volume")}{input("issue", "Issue")}</>}
        {section !== "value-added-courses" && input("edition", "Edition")}
        {section === "fest" && input("video", "Video URL", "url")}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Attachments</legend>
        {record?.draft.attachments.map(({ name, path }) => (
          <label key={path} className="flex items-start gap-2 break-all text-sm">
            <input type="checkbox" className="mt-1" checked={keep.includes(path)}
              onChange={(event) => setKeep(event.target.checked ? [...keep, path] : keep.filter((item) => item !== path))} />
            Keep {name}
          </label>
        ))}
        <Input type="file" aria-label="Add attachment" accept={allowedAttachmentTypes} disabled={keep.length >= 6}
          onChange={(event) => setFile(event.target.files?.[0])} />
        <p className="text-xs text-muted-foreground">PDF, JPG, PNG, or WebP. Add one file per save, up to six per entry. Each file can be up to 5 MB.</p>
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" aria-expanded={preview} onClick={() => setPreview(!preview)}>Preview</Button>
        <Button type="submit" value="draft" variant="secondary" disabled={busy || unpublishing}>Save draft</Button>
        <Button type="submit" value="publish" disabled={busy || unpublishing}>Publish</Button>
        {record?.published && <Button type="button" variant="outline" disabled={busy || unpublishing} onClick={onUnpublish}>Unpublish</Button>}
      </div>
      {preview && (
        <section className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs text-muted-foreground">Draft preview · {fields.topic}</p>
          <h3 className="my-2 break-words text-xl font-bold">{fields.title || "Untitled entry"}</h3>
          <EntryContent entry={{ ...fields, video: fields.video.startsWith("https://") ? fields.video : "", attachments }} draft />
        </section>
      )}
    </form>
  );
}
