# Roadmap

- [x] Make committee portraits circular and add admin crop/position controls; desktop/mobile portraits and standalone crop/zoom output verified (800×800 JPEG), four committee tests pass and build OK. Signed-in upload/readback remains blocked below.

- [x] Replace homepage event listings/categories with four core committee placeholders; add admin dashboard member details, display order, photo upload, add/remove controls. Homepage desktop/mobile verified, no overflow or page errors, build OK and 52 tests pass; existing registration pages preserved.
- [ ] Verify signed-in committee save/reload and photo upload/readback — blocked: no requesting-user account matches for automatic test sign-in; user must sign in in preview or select an account for testing.

- [x] Add professional INARA 2026 homepage with official logo, 17 live event cards, category filters, section navigation, FAQ, configured fest information and final registration CTA. Verified desktop/tablet/mobile layouts, registration form, mobile navigation and signed-in dashboard/settings/events/registrations/payments/scanner; no browser errors, build OK and all 48 tests passed. No changes to registration, authentication, payment or ticket logic; live-camera and real-payment operations were not repeated and the homepage is not published yet.

- [x] Separate student pages and admin entrance/navigation while preserving shared registrations and payments; verified student-to-admin navigation, desktop/mobile entrance, signed-in dashboard/settings, and sign-out to admin login; routing test passed and build OK.

- [x] Add admin dashboard per-event WhatsApp invite editing and matching links after registration; verified 17 editable rows, save/reload/removal, public-page exclusion and a new unpaid registration displaying its matching link after refresh; seven focused tests passed. Temporary invite restored to blank after testing.

- [x] Apply official INARA color tokens across existing pages and overlays, preserving functionality; verified 13 public/signed-in routes, six mobile views and event-edit dialog with no page errors or horizontal overflow; 45 existing tests passed, including database ticket approval/check-in tests. Private token-page visuals and real-camera scanning were not re-exercised for this color-only update.

- [x] Connect Google Sheets using the 023demouser@gmail.com account — connection linked and verified (confirm the sheet landed in that account's Drive)
- [x] Build live per-event Google Sheets sync — sheet ID per event, admin create/link/unlink/backfill controls, server-side append on registration, non-blocking on sync failure; verified end-to-end on Solo Dance
- [x] Create and link sheets for the remaining 16 events — verified all 17 event sheet links persist after reloading Admin Events.
- [x] Payment screenshot screening — OCR via AI vision (Tesseract.js can't run on this server runtime), UTR/amount/duplicate checks, SCREENING_PASSED vs REVIEW_REQUIRED, admin retry, TransactionIndex + AuditLog sheet tabs; decision rules unit-tested, live OCR verified
- [x] Payment verification completion — Registrations tab (17 columns, upsert per registration), TransactionIndex recheck-before-write (idempotent), "Confirm payment" with bank-checked attestation + note, "Request fix" correction flow, all decisions audited and mirrored to sheets
- [x] Card and button colours — final choice royal-blue cards with cyan buttons (lavender category pills, solid white prices); measured contrast (labels ≥6.5:1, card/field outlines ≥3.7:1, pills 4.8:1 against the card) on home, event detail and events listing with no page errors

- [x] Retune theme to a neon palette (user: "try some neon color")
- [x] Professional dark-neon UI refinement (uploaded brief) — midnight navy theme (#07071B/#090832/#10143A/#11183D), cyan primary buttons, thin borders, removed glows/glassmorphism/hover lifts; tagline set to "POWER TO CREATE"; 45 tests pass, no page errors or overflow
- [x] Two-day event tickets — per-event "Runs on both days" toggle in Admin → Events; multi-day tickets scan once per calendar day and renew at midnight (IST), single-day events stay one-scan-ever; verified with a live database test (VALID → ALREADY_USED → VALID next day); 46 tests pass

- [x] Hide the organiser area from students: long-press the homepage INARA logo opens an in-page Admin/Staff sign-in with a "Back to home" button; the organiser hub page was removed, student header and footer gained a Home button, and sign-in logic was unified in one shared form; 55 tests pass and the browser check confirmed no organiser links, the overlay opening and closing, and the Home button on event pages.
- [ ] Live event-day control room dashboard (user's chosen direction) — real-time check-in counters, capacity bars and a pending-payment queue on /admin; not started.

- [x] Add admin text/image page editing and safe event add/remove controls. Verified signed-in homepage save/public readback, image upload and event registration page, removal/catalogue exclusion, restoration stays closed, and phone-width editor. Original homepage restored and temporary event cleaned up; focused editor/fee/privacy tests pass.

- [x] INARA Wall of Fame — Spotlight banner on homepage below hero, dedicated `/wall-of-fame` showcase, and admin dashboard `/admin/wall-of-fame` to manage podium winners and champions.
- [x] 100% Admin-controlled DJ, Live Band & Special Guest Showcase — Zero hardcoded text, conditional homepage spotlight sections below Wall of Fame, dedicated pages (`/dj`, `/band`, `/guest`, `/dj-host`), dynamic story & photo feed builder with optional description cards, and 1-click live toggle.
- [x] 50% Off Coupon Code Engine (`inara50` / `INARA50`) — Case-insensitive coupon validation, dynamic fee calculation, live UPI QR code dynamic fee parameter updates (`am=${discountedFee}`), struck-through original price with 50% discount badge, authoritative server enforcement, and private payment link coupon application support (`applyCouponToRegistration`).
- [x] WinAnsi Ticket PDF Encoding & Rupee Symbol Sanitization Engine — Implemented automatic transliteration of ₹ to Rs., normalized unicode arrows, stars, and symbols, and guarded font rendering against WinAnsi-unsupported glyphs to prevent crashes when generating/emailing ticket PDFs with ₹ in event instructions or fees; verified with unit tests.
