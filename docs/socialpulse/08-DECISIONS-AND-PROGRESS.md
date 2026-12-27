# Decision log and implementation progress

Initial state: requirements documented; implementation not started; supplied code inspected statically, not run.

## Confirmed decisions
| ID | Decision |
|---|---|
| D01 | Personal single-operator workspace, CEO sees own app dashboard/PDF. |
| D02 | Local hosting, installable responsive PWA, offline record edits (not full offline media uploads/downloads). |
| D03 | New frontend, retain/refactor useful existing backend. |
| D04 | Premium Apple-inspired original UI, light and dark, global search, shortcuts, Ctrl+K, quick-add, drag/drop, customizable widgets, bulk import/export. |
| D05 | Permanent original posters/reels and versions, previews/downloads, client/year/month folders, usage dashboard, flexible backend. |
| D06 | Mandatory client workspace with complete work timeline and per-client calendar; one master calendar globally. |
| D07 | Manual external publishing only, no publishing engine executing. |
| D08 | Client data incl contacts, links, brand, services, contracts, targets, budgets, notes, payments. |
| D09 | Customizable content statuses, recorded approval/feedback and per-platform actual publication details. |
| D10 | Calendar day/week/month, drag-drop, client/type/status filter, festival calendar, one-way Google sync. |
| D11 | In-app and Google Calendar reminders for agreed events, deadlines and reports. |
| D12 | SEO entirely excluded; basic advertising and billing tracking only. |
| D13 | Social metrics manual/CSV/Excel imports now, optional read-only analytics integrations future only. |
| D14 | Internal Power BI-style dashboard plus PDF reports, no actual Power BI integration. |

## Proposed defaults pending confirmation or implementation audit
| ID | Proposed decision | Status |
|---|---|---|
| P01 | React/Vite/TypeScript, UI library and calendar/chart libraries after license/fit check; retain Node/Express/SQLite WAL. | Proposed |
| P02 | Asia/Kolkata default timezone, INR default currency, minor-unit money storage. | Proposed |
| P03 | Count unique content deliveries once and platform publications separately; report basis explicit. | Proposed |
| P04 | Initial status templates mapped to stable reporting categories; arbitrary user labels supported. | Proposed |
| P05 | Manual backup/restore recommended even though automatic backups not selected. | Proposed |
| P06 | Storage adapter local filesystem first; configure later optional cloud paths according to need; file-size/disk limits set after audit. | Proposed |
| P07 | Conservative minimal Google event details, configurable calendar and event types. .ics export optional fallback. | Proposed |
| P08 | Report branding and ability to include/exclude billing; no accidental private data sharing. | Proposed |
| P09 | Reminder offsets, overdue and target-risk thresholds, festival data source/yearly review. | Proposed |
| P10 | Source migration treatment for ambiguous publishing status and missing files; no guessing. | Proposed |
| P11 | Offline conflict UI and stable operation IDs; no offline write loss. Actual support depends on browser/platform. | Proposed |
| P12 | Legacy publishing source may be preserved separately, active execution completely removed. | Proposed |
| P13 | PDF technology and open-source library selections to be decided after inspection. | Proposed |

Update proposed decisions when confirmed. Record dates, rationale, consequences; if a change contradicts product scope get operator approval before proceeding. Do not mark a decision confirmed simply because an agent chose it.

## Phase status
| Phase | State | Evidence / blocker |
|---|---|---|
| 0 Audit/safety | Passed | 0097f1d |
| 1 Foundation/clients | Synthetic checks passed | See evidence below |
| 2 Content/assets | Synthetic checks passed | See evidence below |
| 3 Timeline/calendar/tasks | Synthetic checks passed | See evidence below |
| 4 Notes/reminders/sync | Mock verified, live pending | See evidence below |
| 5 Targets/campaign/billing | Synthetic checks passed | See evidence below |
| 6 Reports/productivity | Synthetic checks passed | See evidence below |
| 7 PWA/release | Release pending | See evidence below |

## Log template (append after each work session)
- Date / phase / checklist IDs:
- Summary of implementation:
- Files changed:
- Tests executed and actual results:
- Migration counts/issues or UI verification:
- New decisions and rationale:
- Unfinished items / risks / blockers:
- Next unblocked checklist item:

## Risk register initial
- R1 Legacy server starts scheduler; avoid any execution until safely retired.
- R2 Legacy cleanup can remove media; protect archive before import/publishing status changes.
- R3 Archive contains live DB/WAL/SHM and .env; secret/data exposure and incomplete copy risk.
- R4 Existing runtime/dependency versions and auth/migration safety are unverified.
- R5 Local-only host cannot guarantee remote/mobile access or alerts when powered off.
- R6 Google Calendar OAuth and actual integration require external permission/configuration; mocks do not prove live integration.
- R7 Offline record edits require conflict handling and persistence; media upload offline is excluded.
- R8 Media disk capacity and backups are critical; no unlimited storage promise.
- R9 Reporting must not conflate planned/published or duplicate cumulative/snapshot metric values.
- R10 User expects a complete functional UI: avoid fake counts and placeholder buttons, verify all core interactions.

**Do not write real client credentials into this log.**

## Phase 0 • 2026-12-26 IST
Base f9ba95f on main (ahead one), origin configured. Branch codex/socialpulse-workspace. Original pack and untracked hardening assessment preserved. New SRS supersedes publishing roadmap. Windows Node 24.20, npm 11.19. npm install --ignore-scripts --no-audit --no-fund and npm test (loopback allowed) passed 1/1 including health, absent legacy routes, import guard and sentinel.
node scripts/baseline.cjs copied posts.sqlite plus WAL/SHM under ignored backup-local/1798224951437. SHA256 before/copy/after matched. Replayed WAL on separate check copy and verified integrity of both check and vacuum snapshot. 2 clients, 3 posts, 1 account, 2 metric snapshots, uploads empty. Same disk only. Does not cover external paths. Keep originals and backup private.
03 audit matches checkout including ad hoc DB initialization, scheduler dispatch/metrics/cleanup, db unlink, platform and review/inbox/queue routes, token storage and legacy tests. All disconnected from new server, npm and CI. No .env loading. No old startup or live tests. Only dist served. Use new owner credentials and separate workspace.sqlite. Follow 03 mapping v1 on synthetic copies first, transaction + stable IDs and issue report. Roll back by discarding only a failed staging destination after approval, retain original files and branch. No live switch.
Plan IndexedDB record cache plus operation IDs and optimistic versions. Direct dependencies MIT except TypeScript and Playwright (Apache-2.0), verify lock before release.

## Phase 1 • Windows
npm run build generated dist. npm test passed 4/4 on Node 24, including Chrome login/create/open/sign out at 1240 and 375 px, both themes and horizontal overflow checks. API tests cover two clients, profile metadata, scope filtering, archive/restore, workflow ordering and persistence, session rejection, replay and stale edit. Logo picker and other optional fields still need full visual review. A single operator uses scrypt and a volatile 12h HttpOnly session. No legacy auth import. Routes use hash navigation. SQLite v1 uses scoped records plus immutable revisions.
P1-04 partial. scripts/migrate.js on synthetic copy dry-run 0, applied 2, repeated 0, integrity ok, credentials excluded. Missing media and ambiguous outcomes flagged. Metrics and proven publication histories pending. Do not run on live data. Content schema introduced for this staging test.


## Phase 2
npm run build and npm test passed 5/5. FFmpeg 9 synthetic PNG and MP4, two versions each, authenticated range 206, anonymous 401, preview 200, bytes equal on download and DB reopen. Traversal and invalid PNG rejected. v2 disk adapter and metadata table. Content draft/edit, manual platform outcome and synthetic missing file warnings covered. UI drag/progress, notes, gallery filtering, out of space and explicit deletion require more verification. No delete API. Failed writes may leave unreferenced files.

## Phase 3
npm run build and npm test 6/6. India midnight, master/client equality, task completion, stable IDs, feedback, approval, actual versus rescheduled plan and unrelated-client exclusion tested at API level. Calendar range and drag UI need browser tests. Festivals are manually entered for each client, no reviewed regional list yet.

## Phase 4
npm run build and npm test 7/7. Synthetic linked reminder catch-up, read persistence, reschedule and cancellation. A duplicate overdue alert on standalone reminders was fixed. Test-only calendar adapter verifies retry, stable reschedule ID, minimal data, remote edit isolation and delete. No Google connection, transport, user settings or live authorization yet. Notes use safe text formatting and checkbox parsing. Full attachment and UI verification pending.

## Phase 5
npm run build and npm test 8/8. Verified 10000 minus 4000, complete payment, overpayment rejection, INR budget separate from outstanding, two publication records for one delivery, month boundary, absent versus zero target, due and renewal alerts. Campaign activity links pending. Display assumes two decimal currency units.

## Phase 6
npm run build passed. npm test 9/9 including atomic dry run, duplicate rollback, missing vs zero, date filtering, 36 synthetic snapshots in a Chrome A4 PDF reopened by pdf-lib (>1 page), billing hidden by default. Dashboard and print share the same DOM and query. PDF uses browser print dialog. Visual clipping review, actual spreadsheet fixtures, widget customization, global keyboard and bulk JSON tests pending. PapaParse, read-excel-file, pdf-lib and idb-keyval MIT, verify via lock.

## Phase 7
npm run build and npm test 9/9. Chrome offline reload, single replay version increment, intentional concurrent server edit and explicit discard verified. AES-GCM encrypted IndexedDB records, key scoped to tab and session. Single tab only. Synthetic SQLite backup and restore validated 4 originals + 4 previews. SHA256 compared against original legacy manifest again, unchanged. Install prompt, full visual review, clean install and live switch pending. No approved live writes.

## Phase 4
Follow-up. npm run build and npm test 10/10. Injected mock HTTP verifies state check, encrypted token storage, minimal event insertion, update and disconnect. Sync disabled without settings and authorization. Queue scoped to calendar. Real provider responses and live sync unverified (P4-11). Restored workspaces clear calendar authorization.

## Cross-phase verification • Windows, Node 24.20
npm run build and npm test passed 11/11 after fixing Ctrl+K focus. Migration dry run now validates with transactional rollback. Synthetic copy inserted four entities (client, scheduled creative, evidenced publication and snapshot), second pass zero. Snapshot zero counts with no supporting raw evidence stay unknown. Legacy media references are flagged for manual recovery, no automatic media import. No live migration.
Chrome tests cover calendar drag and editor, three views, Ctrl+K record lookup, pinned meeting notes, literal markup rendering, attachments, media type filter, CSV/XLSX preview and commit, new JSON import and private export, saved widget preferences, PDF, offline replay and conflicts. Verified 1280 light and 375 dark layout. Replaced clipped mobile tabs with a section picker. Campaign-task link, storage usage sums, reversible removal with confirmation and revision protection verified. Permanent deletion remains disabled.
Correction to dependency note: idb-keyval is Apache 2.0. See package lock. All tests use synthetic data.

## Release checkpoint · Windows, Node 24.20.0, npm 11.19
- npm run lint (Prettier), npm run build (tsc --noEmit and Vite) and npm test passed. 11 tests, zero skipped. No legacy test execution. A separate fresh test directory with copied package files and web sources passed npm ci --ignore-scripts --prefer-offline --no-audit --no-fund and npm run build.
- Synthetic media included an actual one-page PDF dropped on a note, generated poster and reel revisions, range responses and byte comparisons, backup and restore. Mocked low disk returned 507. Oversized transfers are bounded. Archive requires the file ID and confirmation, rejects referenced parents, hides access and can restore. No irreversible purge. Unregistered failed uploads may remain on disk.
- Report and festival alerts tested. Chrome rendered a three-page A4 progress report, opened by pdf-lib. pdftotext found all 26 fixture channels and all three pdftoppm pages were visually checked with no clipping. Manual browser checks were run from ignored temporary test-results scripts. Chrome Page.getInstallabilityErrors returned [] with a fresh persistent profile after service worker activation. No installation on the operator profile. Edited a synthetic Republic Day date, filtered the calendar by Festival and checked All day. Fixed-date templates only, verify yearly and enter movable regional festivals manually.
- Original posts.sqlite, WAL and SHM SHA256 still match the backup. Local uploads remains empty. No private binaries in the branch diff. No push or live data switch.
- Release remains open. P4-11 needs a designated authorized Google test calendar. P7-07 and P7-08 need the full operator walkthrough and comprehensive visual/keyboard coverage. Current tests cover selected synthetic journeys. P7-11 requires separate migration and switch approval after reviewing the staged issues. Unverified legacy files must be located manually. Single-tab offline records only. Financial display assumes two decimal places. Restore does not reconnect Google. Never run the old scheduler.

## Operator decision • password-free local access
The operator requested direct access for personal use. This supersedes login and password requirements in earlier specifications. Anyone able to access the local server on the computer can use the workspace. Keep the loopback listener, same-origin checks and automatic HTTP-only session. Existing key material is retained for offline cache compatibility. New workspaces get random key material. No password setup, login or logout. Google authorization remains separate.
npm run build passed. npm test 11/11 passed on synthetic workspaces, including direct browser entry, reload, offline replay, protected file routes and cross-origin rejection.

## Phase 8.1
Verified a private SQLite backup and 10 registered media files including previews before work. No production migration. Client URLs keep existing IDs. npm run build and node --test checks/browser.test.js checks/flows.test.js passed 2/2. Chrome opened the dedicated profile, edited only through Edit profile and reloaded the scoped route offline and online. Separate two-client checks follow.

## Phase 8.2
npm run build and node --test checks/workspace.test.js checks/flows.test.js passed 2/2. Verified one three-platform reel, another same-title reel, different-date posts, client isolation, master calendar, Reel filter, timeline history and preservation of all six publication records. Raw event feed remains unchanged for reminder and sync workers.

## Phase 8.3
npm run build and node --test checks/workspace.test.js passed. Chrome submitted one creative with three links, verified all three link destinations in a read-only panel and one calendar card. Atomic records use the existing validated batch endpoint. Optional media uploads follow record commit, with separate error handling. Multi-link creation requires a connected local backend. Approval history stays on the timeline.

## Phase 8.4–8.6
Added scoped activity history and media labels, optional technical events, creative navigation, recent client shortcuts, a daily dashboard and clearer monthly delivery vs platform counts. Links are entered manually. Gallery marks missing media, no generated substitutes. The dashboard uses the local India month. Campaign and banner notes retain their original source records.
npm run lint, npm run build and npm test passed (12 tests, none skipped). Synthetic Chrome checks include 1366px light and 375px dark profile screenshots, switching clients, media indicators, multi-link entry, timeline history, grouped calendar, PDF and offline flows. Same-day Reel has one card and three link labels. Independent read-only comparison of records, changes, files and removed rows and all 10 registered file checksums matched the pre-phase local snapshot. Verified December display projection shows seven published creative cards from 13 platform posts, with design and campaign milestones separate. Local server returned the current dist index. No external publishing, live calendar test, or migration.


## Payment tracker refinement
INR entry uses rupees and up to two decimal places. Storage remains integer minor units. Existing linked payments retain their allocation. Saving a receipt together with a next payment uses an atomic batch requiring the local server. This tracks payments manually. Client overview and optional report billing show receipt and due amounts.

Lint, production build and all 13 tests passed on Windows. Payment tests cover standalone receipts, fractional amounts, validation, scheduling, partial allocation and settlement, reload and client scope. Only synthetic data was entered. After server restart, records, changes, files and removed tables matched the verified private backup.

## Windows daily startup
Use an on-demand desktop shortcut and a detached Node server. No login task or new data directory. The shortcut uses the existing project path and inherited workspace settings. Verified the Windows launcher command with the server already running and tested cold-start logic using a temporary HTTP fixture. Did not restart the live workspace or test a full reboot.
