# Verification, acceptance and release gates

Use synthetic data and temporary paths for all automated and exploratory tests. Never run the legacy live social tests. Test real Google Calendar only after explicit authorization, against a designated test calendar, and distinguish that verification from mocked tests.

## Test layers

- Unit: date conversions, stable workflow categories, target/delivery counting, payments in minor units, reminders dedup, storage key validation, calendar projections, import mapping and report formulas.
- Backend integration: isolated SQLite lifecycle, schema migration/rollback, FK checks, auth, CRUD, transactions, private upload/preview/download/range, archive, replay/idempotency and sync outbox.
- UI/browser: core routes, form validation, drag/drop, filtering, search, clipboard/keyboard interactions as applicable, mobile/desktop layouts, light/dark rendering. Use test fixtures, no live private data or fake functional UI.
- E2E: use real application server against synthetic temporary DB/media; locally attach genuine test media fixture (not protected customer content), confirm links and persistence on restart; offline reconnect; report PDF.
- Operational: verify start/stop/build, backup and restore, local loopback behavior and docs. If not tested on Windows, say so.
- Tests use deterministic dates (fake clock where possible) and isolated folders; prohibit external network by default. Failing test must not be skipped merely to achieve a passing summary.

## Acceptance matrix

| ID | Requirement | Test scenario / expected result |
|---|---|---|
| A01 | Scope guard | Open/import legacy scheduled posts, change dates/status, manually publish; no call to any social posting/reply/OAuth/auto-analytics adapter; no active scheduler dispatch. Excluded routes absent/disabled. |
| A02 | Data migration | Backup copy contains coherent WAL state; run migration dry-run then migrate copy twice. Counts and mappings stable; no duplicates; missing files/unknown publication status explicitly flagged; source unchanged. |
| A03 | Authentication | Anonymous request to private record/media denied; owner can log in and manage all legitimate records; secrets not logged or exposed; no public auth bypass. |
| A04 | Client profiles | Two clients added, social URLs, logo, services and terms saved; archive one, content/files retained; target, payment and timeline filter remains scoped correctly. |
| A05 | Workflow | Add, rename and reorder a status; report categories remain correct; status removal with references requires reassignment/archiving. |
| A06 | Draft and publishing | Create draft with no asset/date; attach media and planned date later; record actual per-platform URL/date manually; one unique creative and two platform stories/posts (if two platforms) counted separately. No network call. |
| A07 | Media durability | Upload fixture image/video and revision; verify original checksums, new version, playable preview/range, download; restart, mark published, simulate retention age; originals retained. |
| A08 | Media reference safety | Attempt unsafe filename/path traversal, oversized or disallowed file; rejected. Archive/delete linked file: confirmation or safe refusal; missing storage path yields visible error. |
| A09 | Client timeline | One client draft→feedback→approval→published plus note/shoot/campaign events; timeline shows meaningful chronology and source links; second client events absent; idempotent retry does not duplicate. |
| A10 | Calendar projection | Dated record appears in master and correct client calendar; no other client's calendar; daily/weekly/monthly views agree; drag planned event updates actual source and reminder, actual past event read-only. |
| A11 | Dates | Events around IST midnight/month-end retain expected day in periods; all-day festivals stored losslessly; changes adjust reminders and report boundaries. |
| A12 | Notes | Create rich-text pinned note with attachment and checkbox; search it, turn action into linked task; safe sanitization, client timeline links; update not duplicated. |
| A13 | Local reminders | Configurable lead time for scheduled content/approval/payment/contract/festival/target/report; worker emits one notification, rescheduled/cancelled rules handled correctly; restart catch-up deduplicates. |
| A14 | Google Calendar mock | Connect test adapter, map event ID, create/update/delete and retry; repeated operations do not create duplicates; remote changes never overwrite local; credentials/connection failures pause visibly. |
| A15 | Live Google Calendar (conditional) | Only with operator authorization: designated test calendar; create harmless test event, update, remove, confirm one-way sync and Google reminder configuration. Mark unverified if permission/config unavailable. |
| A16 | Campaigns | Track campaign dates, budget and state; timeline/calendar shows relevant events; reports label budgets not spend; no ad API. |
| A17 | Billing & targets | Due 10,000 currency minor units, paid 4,000 → balance 6,000; partial/overdue status appropriate; multiple currencies not silently combined; no accounting/invoice actions. Explicit target and missing/zero cases computed correctly. |
| A18 | Performance import | CSV/Excel preview accepts valid records, flags unmatched/duplicates, preserves blank metrics as unknown, stores snapshot date/source; reimport doesn't duplicate; manual entry works. |
| A19 | Dashboard | Verify synthetic known totals, period filters, client breakdown, current targets, status, budget, outstanding, trends and creative previews; data matches report query, no fake count. |
| A20 | PDF | Export chosen client/date filters, verify period/actual totals, open PDF, inspect every page for clipping, readable labels and creative privacy. |
| A21 | Productivity | Global search returns source links, Ctrl+K works, quick-add available, drag/drop upload and bulk import/export work with validation/feedback. |
| A22 | PWA offline | Installable on supported origin; cache selected records, stop backend, edit cached record and reload, reconnect → replay exactly once; conflicting edit displays resolution, sign-out handles pending data explicitly. |
| A23 | Privacy | Cached private records protected/cleared appropriately, no publishing tokens imported, no exposed permanent media static route, network bound to local by default. |
| A24 | Backup/restore | Consistent test DB and media package restores records and verifies original media checksums; restore paths never overwrite live originals without explicit authorization. |
| A25 | UI quality | Desktop/mobile, both themes, keyboard navigation, meaningful error/empty states, no overflow/overlap, all buttons perform advertised actions. |
| A26 | Release | Clean local setup/run/build from documented steps, restart persistence, report limitations and setup requirements to operator. |

## Release walk-through (operator-facing)
1. Start clean local installation using documented command and create single account.
2. Add two clients using synthetic or approved data. Set branding, dates and monthly targets.
3. Plan and upload poster/reel with cover, caption, publication dates and platform selections; show both client and master calendars.
4. Add revision, feedback and approval; show the original still downloadable; drag a date; show reminder update.
5. Record publication manually per platform; show timeline and delivered counts. Verify no remote posting.
6. Add client note→task, shoot, festival reminder, campaign and payment/contract entries. Check client calendar.
7. Enter/import metrics; filter dashboard; export PDF and inspect.
8. Restart and confirm persistence. Test offline edits on cached records, reconnect and demonstrate replay/conflict handling.
9. Review exclusion gate, backups, storage capacity, unresolved legacy records and Google sync status.
10. Only switch approved live data after separate operator approval. Keep verified rollback.

## Evidence template per test
- Test ID, phase/checklist IDs:
- Environment and version:
- Exact command / steps:
- Expected result:
- Actual result and timestamp:
- Status: pass / fail / blocked / unverified:
- Files/tests or sanitized evidence path:
- Known limitations:

**Global gate:** do not label product complete if mandatory A01–A14 and A16–A26 fail. A15 requires real authorization; mark separately if unverified. A mocked adapter cannot justify a claim that live Google sync works. No in-app notification guarantee while local process is off. Test evidence must never contain actual credentials or private media.
