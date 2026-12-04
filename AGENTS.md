<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## INARA 2026 archive

The fest concluded on 14 November 2026. Keep the public site read-only. Legacy
participant links redirect to the archive, and public registration, lookup,
payment proof, student ID upload and ticket retrieval are retired. The
registration and payment rules below document the historical workflows and
still apply to any retained staff tools. Preserve historical Supabase records,
role checks and administrative exports. Cron sheet sync requires the existing
Lovable cron bearer secret.

## Architecture rules
- Page text and images use a validated field registry and atomic per-page settings updates; layouts and security/payment rules are not editable content.
- Event removal is reversible soft removal: hide from the public catalogue and block new registrations while preserving historical registrations, tickets and linked sheets.
- Editorial images use admin-authorized uploads to private site-images storage and short-lived URLs on public reads.
- Homepage-only navigation, footer and presentation stay isolated from PublicLayout and StaffShell; event cards and festQuery remain shared so the homepage cannot duplicate registration data or change protected workflows.
- Student pages use PublicLayout; the admin entrance uses AdminLayout and protected management pages use StaffShell, sharing existing server functions and data to keep administration separate without duplicating registrations.
- Student-facing chrome must never link to organiser routes: entry is a long-press on the homepage logo opening an in-page sign-in overlay, so students browsing the site are never handed the admin area; keep organiser sign-in reachable only through that gesture or a saved address.
- Per-event WhatsApp invites are edited through admin-role-checked server functions and excluded from the public catalogue; registered participants read their event's invite through the existing secret-token portal.
- Theme colors, gradients, shadows and overlays are centralized in `src/styles.css`; components consume semantic tokens so palette updates never alter workflows. Preserve high-contrast QR encoding and print output independently of the screen theme.
- Event illustrations are mapped by stable event slug in a shared browser-safe module so cards and registration pages always use the same image.
- Server functions live in `src/fns/*.functions.ts` (not `src/server/`, which the import-protection plugin treats as server-only and blocks from client graphs).
- Students are accountless: access is via a secret token link; only its SHA-256 hash is stored in `registrations.access_token_hash`.
- Sensitive tables have RLS with no client policies; all access goes through server functions using the service client after a `has_role` check via the caller's own client.
- Payment approval, rejection and check-in must go through the SQL functions `approve_payment` / `reject_payment` / `check_in_ticket` (row locks + unique constraints) — never reimplement in app code.
- Fee rules live in `src/lib/fees.ts` and are recomputed server-side; the client value is display-only.
- Payment proofs are uploaded through `/api/public/payment-proof` into the private `payment-proofs` bucket; admins view them via short-lived signed URLs.
- Student ID JPGs are uploaded via the secret-token-authorized `/api/public/student-id` endpoint into private `student-ids` storage; admins receive signed URLs only after server role checks to protect identity documents.
- Event exports build the XLSX workbook (keyed by event IDs, including empty events) on the server after an admin check, store it in the private `admin-exports` bucket and hand back a short-lived signed download URL, because blob downloads fail inside mobile webviews; sheets never include private document links.

- Core committee details use a public-read-only table and admin-role-checked server functions; member photos stay in private storage and are exposed only as short-lived signed image URLs for homepage display.
- Committee portraits are cropped client-side with react-easy-crop and exported as square JPEGs before the existing private upload; circular masking stays presentation-only so no schema or upload permission changes are needed.

- Wall of Fame details use the public-read-only `wall_of_fame` table with admin-role-checked server functions (`getAdminWallOfFame`, `saveWallOfFameEntry`, `deleteWallOfFameEntry`).
- DJ, Live Band, and Special Guest showcase acts use the `dj_hosts` table and admin-role-checked server functions (`getAdminDjHosts`, `saveDjHost`, `deleteDjHost`, `toggleDjHostPublished`).
- Zero hardcoding rule: Headline act sections on the homepage (`primaryDj`, `primaryBand`, `primaryGuest`) and inside pages (`/dj`, `/band`, `/guest`) must never display fallback placeholder text; if unconfigured or blank, the section remains entirely unrendered.
- Headline act images and story block photos are uploaded to private `site-images` storage and resolved to public visitors via short-lived signed URLs.

- Google Sheets Real-Time Sync: Public registrations record immediately to both the event tab and the master `Registrations` tab via `recordInitialRegistration`. Free event ID uploads immediately sync with `REVIEW_REQUIRED`. All sheet writes use non-blocking `try/catch` logic so sheet API latency never blocks student registrations.
- Google Sheets Batch Appending & Caching: Appending multiple rows must always use `appendRegistrationRows` or `appendRowsToTab` in a single HTTP request to avoid Cloudflare Workers' 50 subrequests limit. Sheet tab metadata is cached in-memory (`getSheetTabs`) for 60 seconds.
- Google Sheets Auto-Sync: `StaffShell` automatically triggers `autoSyncToMasterSheet` whenever an admin opens the admin portal, with a 2-minute session throttle and recurring 3-minute checks while open.
- Zero-Test-Data Policy: The Master Google Sheet (`GOOGLE_MASTER_SPREADSHEET_ID`) is actively monitored by the College Principal. Never insert dummy, test, mock, or fake student entries.

- Coupon Engine Rules: Coupon definitions and discount calculations reside in `src/lib/coupons.ts`. Client-side calculation is for dynamic form preview, fee breakdown, and UPI QR code parameter (`am=${discountedFee}`) generation. Server functions `createRegistration` and `applyCouponToRegistration` recompute discounts authoritatively and save the resulting fee in `registrations.amount` while recording `COUPON_APPLIED` audit logs.
