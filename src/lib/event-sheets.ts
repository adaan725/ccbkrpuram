import { utils } from "xlsx";

export type SheetRow = { event_id: string; ref: string; leader_name: string; college: string; usn: string; email: string; mobile: string; team_name: string | null; participant_count: number; amount: number; status: string; created_at: string; team_members?: { name: string; usn: string | null }[] };

export function buildEventWorkbook(events: { id: string; name: string }[], rows: SheetRow[]) {
  const book = utils.book_new();
  const used = new Set<string>();
  for (const event of events) {
    const base = event.name.replace(/[\\/?*\[\]:]/g, " ").trim().slice(0, 31) || "Event";
    let name = base;
    let suffix = 2;
    while (used.has(name.toLowerCase())) { const tail = ` (${suffix++})`; name = base.slice(0, 31 - tail.length) + tail; }
    used.add(name.toLowerCase());
    const data = [["Registration ID", "Event", "Name", "College", "USN", "Email", "Mobile", "Team", "Participants", "Teammates", "Amount (INR)", "Status", "Created"],
      ...rows.filter((r) => r.event_id === event.id).map((r) => [r.ref, event.name, r.leader_name, r.college, r.usn, r.email, r.mobile, r.team_name ?? "", r.participant_count, (r.team_members ?? []).map((m) => `${m.name}${m.usn ? ` (${m.usn})` : ""}`).join("; "), r.amount, r.status, r.created_at])];
    const sheet = utils.aoa_to_sheet(data);
    sheet["!cols"] = (data[0] ?? []).map(() => ({ wch: 22 }));
    utils.book_append_sheet(book, sheet, name);
  }
  return book;
}