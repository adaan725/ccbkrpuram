# Roadmap

- [x] Add separate event registration sheets and Excel export; worksheet isolation tests pass.
- [x] Add payment screenshot and student ID JPG uploads to registration forms, with private admin viewing; real uploads persisted through reload.
- [x] Capture admin UI screenshots — done as part of E2E ticket test.
- [ ] Google Sheets sync: one live Google Sheet per event, appended on each registration.
  - [ ] Link google_sheets app connector to project
  - [ ] Migration: events.google_sheet_id column
  - [ ] Admin: create/link sheet per event (single + all events)
  - [ ] createRegistration appends row to event sheet (non-blocking, failure logged)
  - [ ] Test: register for an event, verify row appears in its Google Sheet
- [ ] Verify signed-in admin sheets, Excel download, and student ID viewing. Blocked: no staff account exists; user must create/sign in to their staff account.
