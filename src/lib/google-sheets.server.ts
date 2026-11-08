// Server-only Google Sheets helpers. Import dynamically inside handler bodies
// so this module never enters the client bundle.

const GOOGLE_SHEETS_API_BASE = "https://sheets.googleapis.com/v4";
const LOVABLE_GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";
export const DEFAULT_SERVICE_ACCOUNT_EMAIL = "inara-sheets-bot@sonorous-summer-513113-a2.iam.gserviceaccount.com";
export const DEFAULT_MASTER_SPREADSHEET_ID = "1XsMR8HEEs_tm6U7CptEwTvnpOyAroz3OMf0kpdxc-FA";

export function getMasterSpreadsheetId(): string {
  return process.env["GOOGLE_MASTER_SPREADSHEET_ID"] || DEFAULT_MASTER_SPREADSHEET_ID;
}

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

function base64url(buf: Uint8Array | string): string {
  const bytes = typeof buf === "string" ? new TextEncoder().encode(buf) : buf;
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getGoogleAccessToken(): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 300) {
    return cachedToken.token;
  }

  let clientEmail = process.env["GOOGLE_SERVICE_ACCOUNT_EMAIL"];
  let privateKeyPem = process.env["GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"];

  if (!clientEmail || !privateKeyPem) {
    const rawJson = process.env["GOOGLE_SERVICE_ACCOUNT_JSON"];
    if (rawJson) {
      try {
        const cleanedJson = rawJson.trim().replace(/^["']|["']$/g, "");
        const parsed = JSON.parse(cleanedJson);
        clientEmail = clientEmail || parsed.client_email;
        privateKeyPem = privateKeyPem || parsed.private_key;
      } catch {
        // ignore
      }
    }
  }

  if (clientEmail) {
    clientEmail = clientEmail.trim().replace(/^["']|["']$/g, "").trim();
  }
  if (!clientEmail) {
    clientEmail = DEFAULT_SERVICE_ACCOUNT_EMAIL;
  }

  if (!privateKeyPem) {
    return null; // Fallback to Lovable gateway if available
  }

  const pem = privateKeyPem
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\\n/g, "")
    .replace(/\r/g, "")
    .replace(/\n/g, "")
    .replace(/["']/g, "")
    .replace(/\s+/g, "");
  const binary = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binary,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  );
  const toSign = new TextEncoder().encode(`${header}.${payload}`);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cryptoKey, toSign);
  const jwt = `${header}.${payload}.${base64url(new Uint8Array(sig))}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(`Google Sheets auth failed: ${data.error_description || data.error || res.statusText}`);
  }

  cachedToken = { token: data.access_token, expiresAt: now + (data.expires_in ?? 3600) };
  return data.access_token;
}

async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const directToken = await getGoogleAccessToken();
  let url: string;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (directToken) {
    url = `${GOOGLE_SHEETS_API_BASE}${path}`;
    headers["Authorization"] = `Bearer ${directToken}`;
  } else {
    // Fallback to Lovable Gateway if service account not configured
    const key = process.env["LOVABLE_API_KEY"];
    const conn = process.env["GOOGLE_SHEETS_API_KEY"];
    if (!key || !conn) {
      throw new Error("Google Sheets credentials are not configured. Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to project settings.");
    }
    url = `${LOVABLE_GATEWAY_URL}${path}`;
    headers["Authorization"] = `Bearer ${key}`;
    headers["X-Connection-Api-Key"] = conn;
  }

  const req: RequestInit = {
    method: init.method ?? "GET",
    headers,
  };
  if (init.body !== undefined) req.body = JSON.stringify(init.body);
  const res = await fetch(url, req);
  const text = await res.text();
  if (!res.ok) {
    if (res.status === 403 || res.status === 404) {
      const email = process.env["GOOGLE_SERVICE_ACCOUNT_EMAIL"] || DEFAULT_SERVICE_ACCOUNT_EMAIL;
      throw new Error(`Google Sheets access denied (${res.status}). Make sure you clicked 'Share' on your Google Sheet and added ${email} as Editor.`);
    }
    throw new Error(`Google Sheets request failed [${res.status}]: ${text.slice(0, 400)}`);
  }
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
  const botEmail = process.env["GOOGLE_SERVICE_ACCOUNT_EMAIL"] || DEFAULT_SERVICE_ACCOUNT_EMAIL;
  try {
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
  } catch (err) {
    throw new Error(`Google requires you to create the sheet in your Drive first. Create a Google Sheet, click Share, add ${botEmail} as Editor, then click 'Link' instead.`);
  }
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

let cachedTabs: { spreadsheetId: string; titles: string[]; expiresAt: number } | null = null;

export function invalidateTabCache() {
  cachedTabs = null;
}

export async function getSheetTabs(spreadsheetId: string): Promise<string[]> {
  const now = Date.now();
  if (cachedTabs && cachedTabs.spreadsheetId === spreadsheetId && cachedTabs.expiresAt > now) {
    return cachedTabs.titles;
  }
  const meta = (await call(`/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`)) as {
    sheets: { properties: { title: string } }[];
  };
  const titles = (meta.sheets || []).map((s) => s.properties.title);
  cachedTabs = { spreadsheetId, titles, expiresAt: now + 60_000 };
  return titles;
}

export async function resolveOrAddEventTab(spreadsheetId: string, eventName: string): Promise<string> {
  try {
    const titles = await getSheetTabs(spreadsheetId);
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    const targetNorm = norm(eventName);
    const match = titles.find((t) => norm(t) === targetNorm);
    if (match) return match;

    const title = eventName.slice(0, 100);
    await call(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: "POST",
      body: { requests: [{ addSheet: { properties: { title } } }] },
    });
    cachedTabs = null;
    await writeHeaders(spreadsheetId, title);
    return title;
  } catch {
    return eventName;
  }
}

export async function appendRegistrationRow(
  spreadsheetId: string,
  sheetTitle: string,
  reg: SheetReg,
  teammates: string[] = [],
) {
  const actualTab = await resolveOrAddEventTab(spreadsheetId, sheetTitle);
  await call(
    `/spreadsheets/${spreadsheetId}/values/${a1(actualTab, "A1:M")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: [rowValues(actualTab, reg, teammates)] } },
  );
}

export async function appendRegistrationRows(
  spreadsheetId: string,
  sheetTitle: string,
  entries: { reg: SheetReg; teammates?: string[] }[],
) {
  if (!entries.length) return;
  const actualTab = await resolveOrAddEventTab(spreadsheetId, sheetTitle);
  const rows = entries.map((e) => rowValues(actualTab, e.reg, e.teammates ?? []));
  await call(
    `/spreadsheets/${spreadsheetId}/values/${a1(actualTab, "A1:M")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: rows } },
  );
}

export async function updateRegistrationStatus(
  spreadsheetId: string,
  eventName: string,
  ref: string,
  status: string,
  fallbackReg?: { reg: SheetReg; teammates?: string[] },
) {
  try {
    const actualTab = await resolveOrAddEventTab(spreadsheetId, eventName);
    const refs = await readKeyColumns(spreadsheetId, actualTab);
    const idx = refs.findIndex((r) => r[0] === ref);
    if (idx >= 0) {
      // Column L is the 12th column (Status in SHEET_HEADERS)
      await call(
        `/spreadsheets/${spreadsheetId}/values/${a1(actualTab, `L${idx + 2}`)}?valueInputOption=USER_ENTERED`,
        { method: "PUT", body: { values: [[safeCell(status)]] } },
      );
    } else if (fallbackReg) {
      // If row was missing from event tab, append it with the current status
      await appendRegistrationRow(
        spreadsheetId,
        actualTab,
        { ...fallbackReg.reg, status },
        fallbackReg.teammates ?? [],
      );
    }
  } catch (err) {
    console.warn(`Failed to update status for ${ref} in ${eventName}:`, err);
  }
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

/** Appends multiple sanitized rows in a single batch call. */
export async function appendRowsToTab(spreadsheetId: string, tab: string, rows: (string | number)[][]) {
  if (rows.length === 0) return;
  await call(
    `/spreadsheets/${spreadsheetId}/values/${a1(tab, "A1:Z")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: rows.map((r) => r.map(safeCell)) } },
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
  const titles = await getSheetTabs(spreadsheetId);
  if (titles.some((t) => t.toLowerCase() === tab.toLowerCase())) return;
  await call(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    body: { requests: [{ addSheet: { properties: { title: tab } } }] },
  });
  invalidateTabCache();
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

/** Inserts a freshly created registration directly into the master Registrations tab. Never throws. */
export async function recordInitialRegistration(
  spreadsheetId: string,
  reg: SheetReg,
  eventSlug: string,
  isFree: boolean,
) {
  try {
    await ensureTab(spreadsheetId, "Registrations");
    const regRows = await readKeyColumns(spreadsheetId, "Registrations");
    const idx = regRows.findIndex((r) => r[0] === reg.ref);
    if (idx >= 0) return; // Already present in Registrations tab

    const now = new Date().toISOString();
    const initialStatus = isFree ? "STUDENT_ID_PENDING" : "PAYMENT_DUE";
    const row = [
      reg.ref,
      reg.leader_name,
      reg.email,
      eventSlug,
      reg.team_name ?? "",
      reg.amount,
      isFree ? `FREE-${reg.ref}` : "",
      "",
      "",
      "",
      "FALSE",
      initialStatus,
      "",
      "",
      "",
      reg.created_at,
      now,
    ];
    await appendToTab(spreadsheetId, "Registrations", row);
  } catch (err) {
    console.warn(`Failed to record initial registration for ${reg.ref} in Registrations tab:`, err);
  }
}
