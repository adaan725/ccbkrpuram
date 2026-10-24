/** Turns any typed name (e.g. "Farhan Khan") into the login ID used for the account ("farhankhan"). */
export function normalizeStaffId(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
}

export function isValidStaffId(id: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{1,29}$/.test(id);
}

export const staffEmail = (id: string) => `${id}@inara.local`;
