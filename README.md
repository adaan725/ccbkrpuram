# CCB

Project: College Fest Registration & QR Ticketing Platform

Build a complete, production-quality, responsive web application for a college fest. The application must support student registration, event selection, team registration, UPI payments, payment screenshot uploads, admin verification, QR ticket generation, and ticket scanning at the event entrance.

This must be a functional full-stack application with a real database, secure authentication, file storage, and working admin workflows—not just a static frontend or mockup.

1. Design and User Experience

Create a premium, modern college-fest website with:

A visually striking landing page featuring the fest name, logo, theme, event dates, venue, and a Register Now button.

A polished, youthful design with cinematic hero visuals, subtle animations, elegant typography, and responsive layouts.

Event category filters, search, event cards, participant limits, pricing, and registration buttons.

A mobile-first registration experience that is easy to use on Android phones.

A professional footer containing organizer information, contact details, rules, and FAQs.

Loading states, validation messages, empty states, and helpful error handling.

A consistent design system across the student portal, admin dashboard, and ticket pages.

Use configurable placeholders for the fest name, logo, theme, dates, venue, official UPI ID, and contact information. Do not invent official details.

2. Event Catalog

Create the following events with editable names, categories, participant limits, and fee rules.

CULTURAL EVENTS:

Solo Singing — 1 participant — ₹100 per person.

Group Singing — 2–8 participants — ₹300 per team.

Solo Dance — 1 participant — ₹200 per person.

Group Dance — 5–12 participants — ₹300 per team.

Fashion Show — 5–12 participants — ₹1,000 per team.

Instruments Playing — solo or group — ₹300 per person, subject to organizer confirmation.

ART EVENTS:
7. Face Painting — 2 participants — ₹200 per person.
8. Nail Art — 1–2 participants — ₹200 per person.

MANAGEMENT EVENT:
9. Quiz — 4 participants — ₹300 per team.

TECHNICAL EVENTS:
10. Reel Making — maximum 3 participants — ₹200 per person.
11. Online Gaming — 1 participant — ₹300 per person.

SPORTS EVENTS:
12. Cricket — 11–15 participants — ₹500 per team.
13. Volleyball — 6–10 participants — ₹500 per team.
14. Football — 9–15 participants — ₹1,000 per team.
15. Chess — 1 participant — ₹200 per person.
16. Badminton Men & Women — singles or doubles — ₹200 per person, with pricing and format configurable by the organizer.
17. Tug of War — 10 participants — ₹200 per person, subject to organizer confirmation.

Display the correct category, fee unit, participant limits, and event-specific instructions on every event card and registration form.

The admin must be able to edit event details, disable registrations, configure pricing, and set maximum registration capacities without changing the source code.

3. Student Registration

Allow students to browse events without logging in and begin registration through a selected event.

Collect:

Student's full name.

College name.

Student USN or register number.

Email address.

Mobile number.

Selected event.

Individual or team participation type, where applicable.

Team name for team events.

Team leader details.

Names and required details of all teammates.

Gender or division only where required by event rules.

Agreement to event rules and payment terms.

Validate all required fields and participant limits. Automatically calculate the correct total fee based on the event's pricing configuration.

For team registrations, collect teammate information in a repeatable form. Prevent invalid team sizes, duplicate registrations where prohibited, and duplicate payment submissions.

Generate a unique registration reference for each registration. Save the registration securely in the database.

4. UPI Payment and Screenshot Upload

Implement a payment page showing:

The total payable amount.

Official fest UPI ID.

A configurable payment QR code.

A Copy UPI ID button.

A clear instruction to pay the exact displayed amount.

A field for the UPI transaction reference or UTR number.

An upload field for the payment screenshot.

Accept permitted image formats such as JPG, PNG, and WebP, with appropriate file size limits and server-side validation.

Store payment screenshots in private file storage. Do not expose public, unrestricted links to payment proofs.

After submission, set the registration status to PAYMENT_PENDING. Show a confirmation page stating that the payment is awaiting organizer verification.

Never approve payments merely because a screenshot was uploaded. Do not generate a valid ticket before payment approval.

5. Secure Admin Dashboard

Build a protected admin dashboard with role-based authorization.

Dashboard statistics:

Total registrations.

Pending payments.

Approved payments.

Rejected payments.

Registrations by event.

Total verified collection.

Tickets generated.

Tickets checked in.

Create a payment verification table with:

Registration ID.

Student name.

Event name.

Team name.

Amount expected.

Transaction reference.

Payment screenshot preview.

Submission timestamp.

Approve and Reject actions.

When approving a payment:

Verify that the registration and payment record exist.

Check that the registration has not already been approved.

Record the authorized admin, verification time, and decision.

Update the registration status to APPROVED.

Generate a unique, cryptographically secure ticket identifier.

Create a QR ticket linked to that ticket identifier.

Make the ticket available to the registered student.

When rejecting a payment, require a rejection reason, update the status to PAYMENT_REJECTED, and allow the student to correct the issue and resubmit payment proof.

Use atomic database operations or equivalent safeguards to prevent duplicate tickets, double approvals, and race conditions.

Only authorized admins may view payment screenshots or approve registrations. Do not expose admin functions through client-side UI checks alone; enforce permissions on the backend.

6. Digital QR Ticket

After successful payment verification, generate a professional digital ticket displaying:

Fest name and logo.

Student or team leader name.

Team name, where applicable.

Event name.

Unique registration ID.

Ticket ID.

QR code.

Payment verification status.

Fest date, venue, and event instructions.

For team events, include the registered team name and team leader. Associate all registered teammates with the same team registration and ticket according to organizer policy.

The QR code must contain an opaque, unique ticket token or a secure ticket URL—not sensitive personal information, transaction details, or a predictable registration number.

Create a ticket page that can be accessed through a secure, expiring or authenticated link. Permit downloading the ticket as a PDF or printable page.

Show a clear message when a ticket has not yet been approved. Never display a valid ticket for a pending or rejected payment.

7. QR Scanner and Entry Validation

Build a mobile-friendly check-in page for authorized event volunteers.

Required functionality:

Request camera permission.

Scan QR tickets using the device camera.

Provide a manual ticket ID lookup as a fallback.

Validate the ticket against the backend.

Display the participant or team name, event, registration ID, and ticket status.

Mark valid tickets as checked in.

Prevent a second check-in for the same ticket.

Display clear statuses: VALID, ALREADY USED, PENDING, REJECTED, INVALID, or WRONG EVENT.

Record the check-in timestamp and authorized volunteer.

Allow event-specific entry validation if enabled by the organizers.

A QR scan must never be treated as valid based on the QR image alone. Validate every ticket against the database. Prevent duplicate check-ins with an atomic server-side operation.

8. Student Registration Portal

Provide a student-friendly portal where students can:

View their registrations.

Check payment verification status.

Re-upload proof after rejection.

View approved tickets.

Download their tickets.

View team details and event instructions.

Provide a secure registration lookup or email-based verification mechanism for students who do not create an account. Do not reveal registration details merely because someone knows a registration ID.

9. Suggested Technology Stack

Use:

Next.js with TypeScript for the frontend and backend application.

Tailwind CSS and a polished component library for the UI.

Supabase PostgreSQL for the database.

Supabase Auth or an equivalent secure authentication provider for admin and student accounts.

Private Supabase Storage for payment screenshots.

A reliable QR-code generation library.

A browser-compatible QR scanning library.

Server-side API routes or server actions for all sensitive operations.

Use environment variables for all secrets. Never expose service-role keys, database credentials, or private API keys in browser code.

If the project already uses a different stack, preserve the existing architecture where practical rather than rebuilding unrelated components.

10. Database Design

Create a properly related database schema for:

users and roles;

events and pricing rules;

registrations;

team members;

payment submissions;

generated tickets;

ticket check-ins;

admin audit logs.

Use unique constraints, foreign keys, appropriate indexes, and database-level access controls.

Keep payment status, registration status, ticket status, and check-in status logically separate. Record all critical admin actions in an audit log.

Prevent users from modifying their own payment verification status, ticket token, admin role, or check-in records.

11. Security and Reliability

Implement:

Server-side authorization.

Database row-level security policies.

File type and file size validation.

Rate limiting for registration lookup and ticket validation.

Secure session management.

Duplicate registration and duplicate payment safeguards.

Server-side fee calculation.

Input validation and safe error handling.

Audit logging for payment decisions.

Protection against unauthorized ticket generation.

Appropriate privacy controls for student information and payment proofs.

Treat screenshot verification as a manual process unless a genuine payment gateway integration is configured. Do not simulate successful payment verification.

12. Required Deliverables

Build the complete application, including:

Public fest homepage.

Event catalog and event detail pages.

Individual and team registration forms.

UPI payment instructions and screenshot upload.

Registration confirmation and status tracking.

Admin login and dashboard.

Payment verification workflow.

QR ticket generation and download.

QR scanner and check-in dashboard.

Database schema and migrations.

Storage configuration and security policies.

Environment variable example file.

Setup and deployment instructions.

Seed data for all 17 events.

Tests for registration, fee calculation, approval, ticket issuance, and duplicate check-in.

Use realistic database-backed functionality rather than placeholder buttons or hardcoded dashboard statistics.

Before completion, test the entire workflow from registration through payment submission, admin approval, ticket generation, and successful QR check-in. Fix errors and document any remaining external configuration required, especially the official UPI ID and production credentials.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cckrpuram.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ad32384d-f730-57c1-bf63-b6c3a190941d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
