# Roadmap

- [x] Connect Google Sheets using the 023demouser@gmail.com account — connection linked and verified (confirm the sheet landed in that account's Drive)
- [x] Build live per-event Google Sheets sync — sheet ID per event, admin create/link/unlink/backfill controls, server-side append on registration, non-blocking on sync failure; verified end-to-end on Solo Dance
- [x] Create and link sheets for the remaining 16 events — verified all 17 event sheet links persist after reloading Admin Events.
- [x] Payment screenshot screening — OCR via AI vision (Tesseract.js can't run on this server runtime), UTR/amount/duplicate checks, SCREENING_PASSED vs REVIEW_REQUIRED, admin retry, TransactionIndex + AuditLog sheet tabs; decision rules unit-tested, live OCR verified
