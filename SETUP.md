# College Fest Registration & QR Ticketing — Setup

## Institutional sections

Apply only `drizzle/migrations/0018_institutional_content.sql` to the existing
Supabase project before deploying this version. This additive migration creates
a private attachment bucket and a new editorial table. It leaves existing data
and roles intact. The application uses the same Supabase environment variables
and credentials as before.

Administrators can open `/admin` directly with their existing staff ID or
email and password. Each entry has a draft and a separate published snapshot.
Use Preview and Save draft to prepare an entry, Publish to replace the public
snapshot, and Unpublish to remove that snapshot while retaining the draft.
Only the published snapshot and its attachments are available publicly.

## Stack
TanStack Start (React 19 + TypeScript, SSR) · Tailwind v4 · Lovable Cloud (Postgres, Auth, private Storage) · `qrcode` (generation) · `html5-qrcode` (camera scanning).
> The brief suggested Next.js; this project's platform uses TanStack Start, which provides the same server-function / API-route model.

## Before going live (required)
1. The first admin account already exists. Public sign-up is disabled — only an admin can create staff accounts.
2. Admin → Settings: replace every `[placeholder]` — fest name, logo URL, dates, venue, **official UPI ID + payee name**, optional payment QR image URL (otherwise a UPI QR with the exact amount is generated), contact details, rules.
3. Admin → Events: confirm fees, team sizes, capacity, open/closed, "subject to confirmation" flags.
4. Admin → Settings → Staff access: create each staff account with a **staff ID + password** and a role — **volunteer** (scanner only) or **admin** — then share the ID and password with the person. There is no public sign-up. Volunteers sign in at `/auth` (staff login → scanner); admins sign in at `/admin-login` (admin login → dashboard).

## Flow
Register (`/events/:slug`) → private link `/r/:token` → pay by UPI + upload screenshot/UTR (status `PAYMENT_PENDING`) → admin approves at `/admin/payments` (atomic DB function issues a ticket with a random 256-bit token) → student's private link shows QR ticket (print / save as PDF) → volunteer scans at `/scan` (atomic single check-in).

## Security model
- Students have no accounts; each registration gets a secret 256-bit access link (only its SHA-256 hash is stored). Lost links are re-issued at `/lookup` only when registration ID **and** email **and** mobile match (rate limited); re-issuing invalidates the old link.
- All sensitive tables have RLS with **no** browser access; reads/writes go through server functions. Admin/volunteer roles live in `user_roles` and are checked on the server for every call.
- `approve_payment`, `reject_payment`, `check_in_ticket`, `hit_rate_limit` are executable only by the server role; they lock rows (`FOR UPDATE`) and use unique constraints (one ticket per registration, one check-in per ticket, one open submission per registration, unique UTR).
- Fees are calculated on the server. Screenshots are validated by size (≤5 MB), MIME and magic bytes, stored in a **private** bucket, and shown to admins via 5-minute signed URLs.
- QR codes contain only an opaque random token — no personal data.
- Payments are never auto-approved; verification is manual.

## Tests
`bunx vitest run` — fee rules, validation, and database integration tests for approval, double-approval race, ticket issuance, rejection and duplicate check-in (integration tests need server credentials and clean up after themselves).

## Known limitations / optional upgrades
- Email-based verification codes for lookup require a verified email sender domain (not configured).
- "Download PDF" uses the browser's print → Save as PDF.
