// Server-only Google Sheets helpers. Import dynamically inside handler bodies
// so this module never enters the client bundle.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";

export const SHEET_HEADERS = [
  "Registration ID",
  "Event",
  "Name",
  "College",
  "USN",
  "Email",
  "Mobile",
  "Team",
  "Participants",
  "Teammates",
  "Amount (INR)",
  "Status",
  "Created",
];

export type SheetReg = {
  ref: string;
  leader_name: string;
  college: string;
  usn: string;
  email: string;
  mobile: string;
  team_name: string | null;
  participant_count: number;
  amount: number;
  status: string;
  created_at: string;
};

async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const key = process.env["LOVABLE_API_KEY"];
  const conn = process.env["GOOGLE_SHEETS_API_KEY"];
  if (!key || !conn) throw new Error("Google Sheets connection is not linked to this project");
  const req: RequestInit = {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
      "X-Connection-Api-Key": conn,
    },
  };
  if (init.body !== undefined) req.body = JSON.stringify(init.body);
  const res = await fetch(`${GATEWAY_URL}${path}`, req);
  const text = await res.text();
  if (!res.ok) throw new Error(`Google Sheets request failed [${res.status}]: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

export function extractSheetId(input: string): string | null {
  const m = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return m[1] ?? null;
  const trimmed = input.trim();
  return /^[a-zA-Z0-9_-]{25,}$/.test(trimmed) ? trimmed : null;
}

function a1(sheetTitle: string, range: string) {
  return `'${sheetTitle.replace(/'/g, "''")}'!${range}`;
}

export function rowValues(eventName: string, reg: SheetReg, teammates: string[] = []) {
  return [
    reg.ref,
    eventName,
    reg.leader_name,
    reg.college,
    reg.usn,
    reg.email,
    reg.mobile,
    reg.team_name ?? "",
    reg.participant_count,
    teammates.join("; "),
    reg.amount,
    reg.status,
    reg.created_at,
  ];
}

/** Creates a spreadsheet titled after the event, with one tab named after the event and the header row. */
export async function createEventSpreadsheet(eventName: string): Promise<string> {
  const created = (await call("/spreadsheets", {
    method: "POST",
    body: { properties: { title: `INARA — ${eventName}`.slice(0, 100) } },
  })) as { spreadsheetId: string; sheets: { properties: { sheetId: number; title: string } }[] };
  const sheetId = created.sheets[0]?.properties.sheetId;
  if (sheetId !== undefined) {
    await call(`/spreadsheets/${created.spreadsheetId}:batchUpdate`, {
      method: "POST",
      body: {
        requests: [
          {
            updateSheetProperties: {
              properties: { sheetId, title: eventName.slice(0, 100) },
              fields: "title",
            },
          },
        ],
      },
    });
  }
  await writeHeaders(created.spreadsheetId, eventName.slice(0, 100));
  return created.spreadsheetId;
}

/** Returns the title of the first tab of a spreadsheet. */
export async function firstSheetTitle(spreadsheetId: string): Promise<string> {
  const meta = (await call(`/spreadsheets/${spreadsheetId}`)) as {
    sheets: { properties: { title: string } }[];
  };
  const title = meta.sheets?.[0]?.properties.title;
  if (!title) throw new Error("The sheet has no tabs");
  return title;
}

export async function writeHeaders(spreadsheetId: string, sheetTitle: string) {
  await call(`/spreadsheets/${spreadsheetId}/values/${a1(sheetTitle, "A1:M1")}?valueInputOption=RAW`, {
    method: "PUT",
    body: { values: [SHEET_HEADERS] },
  });
}

export async function appendRegistrationRow(
  spreadsheetId: string,
  sheetTitle: string,
  reg: SheetReg,
  teammates: string[] = [],
) {
  await call(
    `/spreadsheets/${spreadsheetId}/values/${a1(sheetTitle, "A1:M")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: [rowValues(sheetTitle, reg, teammates)] } },
  );
}

/** Registration IDs already present in the sheet (column A), used to avoid backfill duplicates. */
export async function existingRefs(spreadsheetId: string, sheetTitle: string): Promise<Set<string>> {
  const res = (await call(`/spreadsheets/${spreadsheetId}/values/${a1(sheetTitle, "A2:A")}`)) as {
    values?: string[][];
  };
  return new Set((res.values ?? []).map((r) => r[0]).filter((v): v is string => Boolean(v)));
}

/** Writes the header row only when the sheet is still empty. */
export async function ensureHeaders(spreadsheetId: string, sheetTitle: string) {
  const res = (await call(`/spreadsheets/${spreadsheetId}/values/${a1(sheetTitle, "A1:M1")}`)) as {
    values?: string[][];
  };
  const first = res.values?.[0]?.[0];
  if (!first) await writeHeaders(spreadsheetId, sheetTitle);
}

/** Neutralize spreadsheet formula injection: prefix cells that start with = + - @ */
export function safeCell(value: string | number): string | number {
  if (typeof value !== "string") return value;
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

const TAB_HEADERS: Record<string, string[]> = {
  TransactionIndex: ["normalized_txn_id", "registration_id", "first_seen_at", "duplicate_flag"],
  AuditLog: ["timestamp", "registration_id", "action", "reason", "actor", "request_id"],
};

/** Creates a tab if missing (with its header row), then appends one sanitized row. */
export async function appendToTab(spreadsheetId: string, tab: string, values: (string | number)[]) {
  try {
    await call(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: "POST",
      body: { requests: [{ addSheet: { properties: { title: tab } } }] },
    });
    const headers = TAB_HEADERS[tab];
    if (headers) {
      await call(`/spreadsheets/${spreadsheetId}/values/${a1(tab, "A1:Z1")}?valueInputOption=RAW`, {
        method: "PUT",
        body: { values: [headers] },
      });
    }
  } catch {
    // Tab already exists — appending below is what matters.
  }
  await call(
    `/spreadsheets/${spreadsheetId}/values/${a1(tab, "A1:Z")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: [values.map(safeCell)] } },
  );
}

export const REGISTRATIONS_TAB_HEADERS = [
  "registration_id", "student_name", "email", "event_id", "team_name", "expected_amount",
  "submitted_txn_id", "screenshot_file_id", "ocr_amount", "ocr_txn_id", "duplicate_flag",
  "verification_status", "verification_reason", "ticket_id", "ticket_status", "created_at", "updated_at",
];
TAB_HEADERS["Registrations"] = REGISTRATIONS_TAB_HEADERS;

/** Creates the tab with its header row if missing. Existing tabs and data are left untouched. */
export async function ensureTab(spreadsheetId: string, tab: string) {
  const meta = (await call(`/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`)) as {
    sheets: { properties: { title: string } }[];
  };
  if (meta.sheets.some((s) => s.properties.title === tab)) return;
  await call(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    body: { requests: [{ addSheet: { properties: { title: tab } } }] },
  });
  const headers = TAB_HEADERS[tab];
  if (headers) {
    await call(`/spreadsheets/${spreadsheetId}/values/${a1(tab, "A1:Z1")}?valueInputOption=RAW`, {
      method: "PUT",
      body: { values: [headers] },
    });
  }
}

/** Reads columns A:B of a tab (row 2 onward). */
export async function readKeyColumns(spreadsheetId: string, tab: string): Promise<string[][]> {
  const res = (await call(`/spreadsheets/${spreadsheetId}/values/${a1(tab, "A2:B")}`)) as { values?: string[][] };
  return res.values ?? [];
}

/** Updates row `rowNumber` (1-based) in place with sanitized values. */
export async function updateTabRow(spreadsheetId: string, tab: string, rowNumber: number, values: (string | number)[]) {
  await call(`/spreadsheets/${spreadsheetId}/values/${a1(tab, `A${rowNumber}:Z${rowNumber}`)}?valueInputOption=RAW`, {
    method: "PUT",
    body: { values: [values.map(safeCell)] },
  });
}
