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

### Add Creative editor
Use an active Draft category when available and Pending approval for new creatives. Keep schedule and externally published links separate. Selected files accumulate until removed or submitted. Production build and targeted Chrome workspace test passed on synthetic data (1/1), including three manual links saved after correcting a duplicate. File selection was tested without uploading. No live data or external writes.

### Completed creatives on the calendar
Use workflow category Complete even for renamed stages. Show current status on the original planned date without inferring completion time or publication. A same-day publication takes precedence. Synthetic event tests cover master and scoped calendars, alert removal and reopening. Chrome verified same-day grouping. No live records changed.

### Date picker
Keep direct date entry and add an explicit calendar button. Timed entries keep existing IST time or start at 09:00 when blank. Apply commits the selection to the form. The month-only control remains native. Checked a 375 × 680 synthetic preview and ran the build and full suite (29 passed, Google mocked).

### Logging work after completion
The operator mostly records finished creatives. Direct Add Creative defaults to an active Complete stage when available, superseding the earlier Draft default. Leave approval unrecorded until chosen. Duplicate and festival planning shortcuts retain Draft. Work date uses the existing calendar slot and does not establish an actual publication or delivery. Existing rows require explicit action to change status. Use current workflow data to suppress stale plan alerts and cards. Chrome simulated an older events response, saved past work and marked an open creative complete through reload. Targeted tests passed 4/4. No operator records inspected or edited.

### Workflow and overdue audit follow-up
- Add Creative and campaign creation prefer an active Complete category. Duplication and festival shortcuts prepare drafts. Calendar entry uses a date-only completion for today or earlier and a draft deadline for a future day. The workflow selector remains authoritative. A custom stage in the Cancelled category closes work without a delivery.
- Creative records now allow a separate optional completed value (India wall time or calendar date). The existing versioned JSON envelope and optimistic writes remain unchanged. No database upgrade or automatic rewrite is needed. Old completed creatives retain their calendar location but missing work dates are listed separately in Reports. To include an older item in production totals, edit it and set the actual work date. Mark complete records the current India time. Reopening clears that value and preserves the deadline. Prior values remain in changes.
- Production counts completed work by its recorded date. Planned counts open creative deadlines. Delivery still uses the first recorded publication. Approval remains independent. Open approval queues exclude closed work without modifying the underlying approval. Closed and published creatives stay out of work due, next work and overdue. Festivals and reminders remain visible, with no overdue classification.
- Existing attachments use the same file queue as new creatives. The versioned update endpoint handles edits because the import endpoint only accepts new rows. Failed files remain in memory for retry until reload. Duplicate checks are advisory, based on client, title and file metadata.
- Restart the local app to load the updated server and refresh the browser. No changes to live client records or external calendar events were performed. Tests use temporary storage and simulated calendar delivery.

### Creatives library and simpler navigation
The sidebar and client workspace now group creative records and local files under Creatives. Gallery and List show the same saved creative IDs. Files keeps the existing original and revision viewer, note attachments, downloads, storage totals and restore controls. The existing Content and Media URL fragments still open the associated views. The legacy Publication route remains readable for bookmarks. Publication links, outcome entry, editing and archive controls live inside the creative. No data migration, file moves or changes to storage paths are needed.

New direct creative entries use the active Complete workflow and today's India date when available. Use Status to select a different workflow and change the date for historical work. Existing entries retain their original values, including missing dates, on open. More details contains the optional approval, campaign, cover, contributors, hashtags, planned platforms, description and feedback. The reminder control appears for planned work. Presets include a custom value to retain existing minute offsets.

Use Client settings for contact information, branding and social profiles. Timeline is under More, with technical events under Advanced. Tasks contains a Reminders view. Reports and Payments retain their existing data and URLs. The calendar combines workflow and quick status filters in one menu.

Verification uses only temporary fixtures. A caption-only edit through List was checked against the complete saved object including campaign, lead, cover, workflow, planned and completed dates. The publication record was compared separately. The original file was retrieved through the same ID after the edit and compared byte for byte. No checks used live client records.

### Daily workflow review
1. Keep completion, publication and approval independent. Show one current alert per event. Snoozing preserves the original schedule. Require a client choice when several are eligible outside a client view.
2. Repeated creative entry retains client and work day but clears title, files and publications. Duplicate warnings are advisory. Large files above 32 MiB use metadata matching.
3. Consolidate client navigation and group secondary actions while preserving archive access.
4. Limit upcoming work to seven days and surface unknown historical work dates for manual review. Never infer missing dates from creation timestamps.
5. Batch moves validate versions and open status within a transaction. Preserve local time.
6. Keep billing optional in reports and exclude it from client summaries. Only compare known cumulative measurements for cumulative deltas.
7. Cache calendar snapshots in the encrypted vault after online load. Pending changes overlay cached events. Media stays local outside this cache and the missing media shortcut is hidden offline.

Evidence in the implementation checklist covers 39 passing synthetic tests and a mobile layout sweep. No operator database migration, live media cleanup or external Google writes performed.

### Local team management
The operator requested a directory for managing work. Members are local records with role and availability text. They have no credentials or shared access. Existing contributor text stays intact. Optional assignment IDs use the current record store without a live migration. Personal checklists remain outside team workload.

Team shows current role assignments, pending approvals, deadlines, and completed work. Totals count each item once per view across all assigned roles. On-time comparisons require a planned date and completion date. Turnaround requires an explicit start date. Approval age starts at the operator-entered request date. Saved versions are read-only. Archive preserves history.

Repeat creates an editable next task on demand. No background job runs. Bulk completion uses today in India and never creates publication records. The work batch transaction rejects closed, repeated and stale selections. Availability is descriptive and does not block assignment. No external notifications or employee accounts were added.
Verification after moving optional assignment fields below the main inputs passed npm run build, npm run lint and node --test --test-concurrency=3 checks/*.test.js (41/41 synthetic tests). No original database or media was migrated.

### Design pass for daily work

1. Use system fonts, semantic light and dark colour variables, consistent controls and locally drawn SVG icons. No new remote dependencies.
2. Group the persistent desktop sidebar and remember its collapsed state. Retain the phone section selector and a compact theme shortcut for direct access. The initial appearance follows the OS when no preference is stored.
3. Retain custom workflow options and native editable date inputs. The work-date picker commits a day immediately for date-only entries and retains confirmation for timed plans. Remember only the recent creative type for repeated entry.
4. Keep calendar filters collapsed initially. Mobile List shows dates with work and the selected day or today. Month, week and day views remain available. Team and client filters are independent.
5. Prioritize today's items, overdue work, approvals and monthly completions. Secondary totals and review filters are under More insights.
6. Preserve file families and gallery/list access. Compact no-preview items use an icon. Open-work selection calls the existing version-checked batch endpoint with confirmation.
7. Separate Workload, Members and Performance. Group tasks by deadline, keep inline completion and priority controls, and surface the completed group after an inline completion to allow undo. Personal items stay separate from team assignments.
8. Improve alignment, currency readability, spacing and print controls without changing calculations.
9. Respect reduced motion. Keep dark-mode badge backgrounds paired with their text colours.
10. Use isolated loopback Chrome tests with temporary records. No production launch, live data writes, migration, publishing or external calendar activity.

Test evidence is recorded in the implementation checklist under Design and interaction verification.

### Creative form validation
A work date is required for new completed work or a change to completed status. Previously undated completed records remain editable without inventing dates. Client, name, type and workflow remain required. A publication row requires platform, actual date and URL only when added through the creative editor. Media, caption and time remain optional. The batch API rolls back malformed records and skips publication validation for failed parents. Tested with isolated synthetic data. The original failing payload was unavailable.

### Server compatibility
The December 28 server predates the completed field on Content and rejects it under strict validation. A newer static bundle can be served by the old process. Added an API compatibility header checked by the launcher and at initial browser access before queued writes. The launcher leaves incompatible processes running to protect drafts. Local schema metadata was checked read-only at version 5. No migration required.
