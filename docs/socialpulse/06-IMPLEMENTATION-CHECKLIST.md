# SocialPulse implementation checklist

Status: **in progress**. This is the master backlog and definition of done, not a claim of completion. Check a box only after implementation, relevant automated checks, and (where appropriate) visual/manual acceptance. For every phase record test evidence in 08-DECISIONS-AND-PROGRESS.md. If a task is blocked, record the reason instead of checking it. Scope exclusions are mandatory gates, not optional enhancements.

## Phase 0 — Baseline audit and safety (must finish before running old app)
- [x] P0-01 Read all product docs and repository AGENTS instructions; note conflicts with old README/roadmap.
- [x] P0-02 Inventory actual source, DB/migrations, media, test and runtime dependencies; establish supported Node version.
- [x] P0-03 Inspect Git status, preserve user modifications, create safe working copy/branch.
- [x] P0-04 Document original data paths and produce consistent backup of DB plus media; verify backup readability.
- [x] P0-05 Identify legacy publish startup, routes, queue/retry code, reply jobs, analytics API calls, OAuth and tokens.
- [x] P0-06 Disable/remove all active publishing dispatch before startup; retire queue/approval portal/inbox runtime surfaces.
- [x] P0-07 Disable destructive legacy media cleanup; permanent archive never subject to age-based deletion.
- [x] P0-08 Isolate test DB/media/temp directories, synthetic account data and mock external calls; no live legacy tests.
- [x] P0-09 Sanitize config/docs, ignore secrets/DB/WAL/SHM and media, remove unsafe credential defaults from active app.
- [x] P0-10 Design versioned, dry-run migration and rollback; record decisions about existing auth, DB and media reuse.
- [x] P0-11 Add startup/exclusion regression test (legacy publisher and cleanup cannot execute).
- [x] P0-12 Run safe baseline startup/health on isolated paths; report actual command/results.
**Gate:** no automatic posting or cleanup of original files; original data untouched.

## Phase 1 — Application foundation and client records (FR-01, FR-02, FR-04)
- [x] P1-01 Create React/TypeScript/Vite frontend and integration with retained Express backend; establish local build/run scripts.
- [x] P1-02 Open directly for one local operator without password setup or sign-in, with loopback and same-origin protections; no employee/client accounts.
- [x] P1-03 Add versioned SQLite schema, FK/index checks, explicit record IDs/version fields; no destructive live migration.
- [x] P1-04 Implement dry-run migration mappings, idempotency, issue output and test migration twice on a copy.
- [x] P1-05 Implement responsive premium UI shell, navigation, light/dark theme and keyboard/focus accessibility.
- [x] P1-06 Client CRUD, archive/restore, search/filter, logo/color, company/industry/description.
- [x] P1-07 Contacts, informational social handles/URLs, brand colours/fonts/logos/guidelines, services.
- [x] P1-08 Client workspace routes and navigation (overview/timeline/calendar/content/media/notes/campaigns/reminders/billing/analytics); unfinished surfaces clearly labeled.
- [x] P1-09 Configure workflow statuses (create/rename/reorder/archive safely) with stable reporting categories.
- [x] P1-10 Add validation/error states, empty states, and client-filter tests; client archive retains history.
**Gate:** two synthetic clients can be managed with separate workspaces and persistent status configuration.

## Phase 2 — Content records and permanent assets (FR-03, FR-05)
- [x] P2-01 Create/edit/archive content for posters/reels/video/blog/website and extensible activity types; drafts permit no date/file.
- [x] P2-02 Capture title, client, caption, hashtags, contributors, target platforms, planned date and actual outcomes separately.
- [x] P2-03 Manual status/approval/feedback and per-platform URL/outcome/date publishing history; no network call.
- [x] P2-04 Implement local private persistent asset store and storage adapter interface; configurable root path.
- [x] P2-05 Upload validated images/videos/attachments, handle size/progress/failure; drag and drop.
- [x] P2-06 Preserve original bytes/checksum; generate image/video previews and cover thumbnails without replacing originals.
- [x] P2-07 Version history with separate originals for revisions; associate with content and notes.
- [x] P2-08 Media gallery grouped by client/year/month, search/type/date filters, playable video and original download.
- [x] P2-09 Storage usage dashboard by client/backend; informative out-of-space error.
- [x] P2-10 Authorization/range download checks, private storage, path traversal tests, confirmed file deletion/reference validation.
- [x] P2-11 Handle missing legacy media honestly and test content files survive restart and cleanup regression.
**Gate:** a real test poster and reel with multiple versions can be accessed/downloaded after restart.

## Phase 3 — Client timeline, calendar, work tracking (FR-02, FR-04, FR-06)
- [x] P3-01 Canonical dated-event projection and stable event IDs for content, tasks/activities and later campaign/billing records.
- [x] P3-02 Client timeline shows meaningful past lifecycle events with dates, filters, previews and source links.
- [x] P3-03 Ensure planned dates vs actual publication/completion events are distinct and timeline excludes unrelated clients.
- [x] P3-04 Master and per-client calendars read the same canonical records; day/week/month views.
- [x] P3-05 Client colors/type/status filters, clear planned vs actual labels and visually distinguish overdue/completed.
- [x] P3-06 Click-to-open/create record from calendar, drag editable planned events to reschedule the underlying record.
- [x] P3-07 Task/activity creation and completion for shoots, meetings, festivals and other activities; client/context links.
- [x] P3-08 Indian festival/special day list, editable verified dates and filters; distinguish full-day dates.
- [x] P3-09 Test timezone/local midnight/month boundary behaviour and three views update from one edit.
**Gate:** one content update changes client timeline/calendar, master calendar and source with no duplicated manual record.

## Phase 4 — Notes and reminders; Google Calendar one-way sync (FR-07, FR-08, FR-09)
- [x] P4-01 General/detailed client notes, dated meeting notes, change requests, content feedback with rich text.
- [x] P4-02 Pin/search notes across clients, safe render/sanitize formatted text, attach reference files.
- [x] P4-03 Convert note/action into linked task or custom reminder; timeline includes meaningful notes/feedback.
- [x] P4-04 Local notification centre with configurable date/relative triggers, read/dismiss.
- [x] P4-05 Publishing/deadline/approval/overdue rules; rescheduling cancels/resets pending alert as appropriate.
- [x] P4-06 Festival and report reminders; hooks for billing/contract/target reminders implemented fully in Phase 5.
- [x] P4-07 Persistent deduplicated reminder worker, restart catch-up, error and pending state; no publisher.
- [x] P4-08 Optional Google Calendar authorization/settings (selected calendar, selected event kinds, minimal sensitive data).
- [x] P4-09 Durable sync outbox create/update/delete with stable mapping/dedup; retry, status and disconnect.
- [x] P4-10 Verify one-way sync via mock: remote edit cannot write into local records; reschedule updates correct remote event and reminder config.
- [ ] P4-11 Report actual live verification as separate item: only with operator authorization and a designated test calendar; if unavailable explicitly mark unverified.
**Gate:** reminders work on local app; simulated calendar sync reconciles once and never posts socially.

## Phase 5 — Contracts, targets, basic campaigns and billing (FR-01, FR-10, FR-11)
- [x] P5-01 Client contracts/services, start/end/renewal dates, renewal alerts, timeline/calendar.
- [x] P5-02 Monthly client/content-type targets with validation for period and count; calculate progress.
- [x] P5-03 Basic campaign name/objective/platform/dates/budget/status/notes; linked client/activity; no ad API.
- [x] P5-04 Basic payment obligations, due dates, partial/complete payments, currency minor-unit accounting, outstanding views.
- [x] P5-05 Due/overdue payments, contract expiry and target shortfall notifications; dates in client/master calendar.
- [x] P5-06 Verify partial payment arithmetic, monthly boundaries, target absent vs zero, budget vs spend labels.
**Gate:** client profile reflects real deliverables, due items, budget and payment status without full accounting.

## Phase 6 — Performance, dashboard, reporting & productivity (FR-12, FR-13, FR-14)
- [x] P6-01 Manual social metrics entry with snapshot date/platform/source; nullable values preserve N/A.
- [x] P6-02 CSV/Excel performance import preview, map client/content/platform, flag duplicate/unmatched and commit safely.
- [x] P6-03 Common filtered report query service with explicit delivery counting and metric definitions.
- [x] P6-04 Dashboard: active clients, monthly posters/reels, target vs actual, client comparison, planned vs published.
- [x] P6-05 Dashboard: pending approvals/overdue, views/reach/engagement, campaigns/budgets, outstanding/renewals.
- [x] P6-06 Monthly/quarterly trends and recent actual creative previews.
- [x] P6-07 Client/date/type filters, dashboard widget visibility and arrangement persistence; client Analytics tab.
- [x] P6-08 CEO report view and PDF with report period, charts, preview, optional sensitive billing; same filters and totals.
- [x] P6-09 Test PDF opens, correct data and multi-page layout with no clipping.
- [x] P6-10 Global search across client/content/note/campaign/media metadata with source links.
- [x] P6-11 Quick add anywhere, Ctrl+K command palette and keyboard shortcuts; no inactive controls.
- [x] P6-12 Bulk structured import/export with preview/errors; no silent overwrite.
**Gate:** a filtered report and its PDF agree exactly; source metrics clearly labeled.

## Phase 7 — PWA, offline records, reliability and release
- [x] P7-01 Design PWA cache/outbox early (Phase 1), finish service worker/manifest/installable app; document local secure-origin constraints.
- [x] P7-02 Persist selected record cache and queued offline edits in IndexedDB; survive reload when local backend is unavailable.
- [x] P7-03 Idempotent operation replay and optimistic version conflict UI; avoid duplicate creations/edits or silent losses.
- [x] P7-04 Visible network/backend/sync status, reconnect/retry, auth expiration handling; offline media transfer not claimed.
- [x] P7-05 Protect private API/asset access/cache; loopback default; validate upload paths, tokens/secrets, input/notes.
- [x] P7-06 Document consistent manual backup/restore + test with synthetic data.
- [ ] P7-07 End-to-end local acceptance tests and source-migration tests pass; run lints/typecheck/build with exact commands.
- [ ] P7-08 Visual test desktop/mobile light/dark flows; keyboard operations, responsive no overflow, loading/error/empty states.
- [x] P7-09 Validate local setup on Windows or document test limitation; clear README with run, build, data path, optional Google setup and limitations.
- [x] P7-10 Repeat exclusion tests: no social publishing, SEO, social OAuth, destructive age cleanup; client/CEO accounts not introduced.
- [ ] P7-11 Operator approves migration/production switch separately; retain rollback files and check migration report.
- [x] P7-12 Final report: features, test evidence, unverified live API/OS limitations and blockers; checklist updated honestly.
**Gate:** local-first marketing workspace passes the acceptance scenario; live Google Calendar validation tracked separately if unavailable.

## Project-wide done criteria
- [ ] All in-scope SRS FR-01 to FR-14 trace to implemented, verifiable behaviour.
- [ ] Clients' full timelines and individual calendars are first-class, backed by the same records as master calendar/dashboard.
- [ ] Permanent real assets and revisions are readable; backup/restore documented and tested on synthetic data.
- [x] Excluded product capabilities are absent from active UI/runtime and cannot be triggered by date/status changes.
- [x] No real credentials, databases, or client binary content committed or silently transferred.
- [x] Remaining unknowns, proposed defaults and unfinished integrations are clearly documented.

## Phase 8 — Workspace UX and workflow refinement
- [x] P8-01 Separate, bookmarkable client pages with profile, scoped sections and back navigation.
- [x] P8-02 Group actual posts by creative and local day across calendars, fix type filters and suppress technical clutter.
- [x] P8-03 Read-only creative details with platform links and a unified manual publication form.
- [x] P8-04 Grouped client timeline, optional history, preview gallery and missing-media indicators.
- [x] P8-05 Daily dashboard, monthly targets, client activity and report improvements.
- [x] P8-06 Desktop/mobile regression checks, build, privacy and data preservation verification.

## Payment tracker follow-up
- [x] Record a standalone receipt with client, date, method, rupee amount and purpose.
- [x] Optionally schedule the next payment and apply partial or full receipts against open balances.
- [x] Verify inline errors, currency conversion, linked payments, reload and client isolation.

## Client social profiles
- [x] Support multiple platforms and accounts per client. Verify existing links and new entries survive save and reload in a mobile browser.
- [x] Store and preview standard and landscape logos independently. Confirm both survive reload using a temporary client.
- [x] Improve client editor with section shortcuts, paired logo previews and persistent actions. Verify 390px and 1200px layouts.
- [x] Align social profiles vertically at desktop and mobile widths. Accept two 2 MB logos together and reject oversized uploads.

## Client overview and logo follow-up
- [x] Separate contact, social, payment and brand cards. Provide phone, WhatsApp and email links, compact profile names, platform badges and copyable HEX colours.
- [x] Show last receipt, total remaining by currency, overdue count and next scheduled payment.
- [x] Validate logo contents and decoding independently of browser MIME labels. Support individual downloads, replacements and removals.
- [x] Test the picker with two synthetic 1.40 MB images, reload, exact download and removal. All 16 tests, build and formatting passed. Original reported file was unavailable.

## Task form and checklist
- [x] Default missing task type, explain invalid fields and omit Content and Campaign selectors without dropping saved links.
- [x] Start a checklist with five rows, allow additional items and show saved progress on task cards. Complete on the final tick and reopen on uncheck.
- [x] Verify task creation, validation, reload, completion and reopening in an isolated mobile browser. Check calendar events and existing linked tasks.
- [x] Allow personal checklists without a client. Verify creation, persistence, global events and client isolation in a temporary workspace.

## Checklist popup
- [x] Share direct checkbox updates and Mark all complete between task cards and details. Keep archived checklists read-only.
- [x] Show saving, saved, queued and failed states. Verify rollback, reload, reopening and offline replay from a calendar popup in a temporary workspace. All 19 tests passed.

### Task review fixes
- [x] Combine same-day planned and completed task events on the calendar while keeping timeline history.
- [x] Sort tasks by completion and planned date instead of workflow position.
- [x] Provide completion and reopening controls for ordinary tasks inside details.
- [x] Replace the disabled optional client selector on saved checklists with a clear ownership label.
- [x] Format task timestamps consistently.
- [x] Show checklist counts on calendar cards.

### Payment history follow-up
- [x] Keep payment amounts and actions intact alongside long descriptions.
- [x] Attach and retrieve payment proof separately from creative media.
- [x] Test desktop and mobile payment history, image and PDF downloads, and rejected attachments. All 21 tests, build and lint passed. Verified saved records and file metadata against the backup after restart.

## Phase 9 · Protect payment ownership and money entry
- [x] Lock linked clients, clear unrelated receipt inputs and preview remaining balances.
- [x] Keep stored minor units intact, enter campaign budgets in major units, reject invalid metric values and distinguish exports from backups. Five checks passed.

## Phase 10 · Reconcile dashboard, targets and archived work
- [x] Normalize target types and duplicate checks, show three-day lead, exclude archived work from counts and alerts, retain financial history.
- [x] Align overdue and month-to-date logic, show separate overdue payments and work, and expand dashboard counts. Five tests passed.

## Phase 11 · Improve tasks, reminders, notes and calendar
- [x] Schedule 2–52 separate daily, weekly or monthly reminders with a preview, snooze or complete reminders, and clarify sync scope.
- [x] Convert checklist notes, paste and reorder items, undo bulk completion, filter tasks and preserve timeline history.
- [x] Add Today, Reschedule, month clamping, multi-client festivals and creative shortcuts. Seven tests passed including January 31 recurrence.

## Phase 12 · Strengthen creative and publication workflows
- [x] Validate duplicate links across entry points, suggest creative types and warn about approval mismatches.
- [x] Add cover selection, a file gallery, creative duplication and multiple attachment uploads with progress and retry. Group revisions within filtered months and separate storage totals. Seven checks passed.

## Phase 13 · Connect client work, renewals and payment history
- [x] Add balance and next-work summaries, contact shortcuts, campaign-linked creative and task lists, expired status, renewal copies and reminder previews.
- [x] Add payment notes, month view, copy, duplicate confirmation and reversible proof removal. Six targeted checks passed across the phase.

## Phase 14 · Verified backups, restore rehearsals and report detail
- [x] Separate records import and export from full snapshots and verify recovery in a new folder
- [x] Show report periods, underlying rows, empty months and metric comparisons
- [x] Preview import rows and expand file capacity within a 500-record limit

## Phase 15 · Preserve client context and protect edits
- [x] Keep the selected client during everyday navigation, expose Tasks and Reminders, and separate client search from global search.
- [x] Confirm discards in record editors, improve required fields and keyboard focus, and compare offline edits field by field.
- [x] Suggest workflow display order, flag ties and show affected creative counts before archive.
- [x] Build, formatting and all 27 tests passed. After local restart, health, records, change history, file metadata, removal state and all 12 backed-up files verified.

## Windows launcher
- [x] Start on demand, reuse a running instance and reject an unrelated service. Windows Node 24 passed node --test checks/launch.test.js with a temporary loopback fixture. Desktop shortcut target verified and SocialPulse.cmd exited successfully with the existing app running.

- [x] Add Creative regression — npm run build and node --test checks/workspace.test.js passed (1/1). Chrome checked defaults, 375px field overflow, attachment selection/removal and duplicate link correction.
- [x] Complete workflow clears overdue creative alerts. node --test checks/events.test.js (2/2), npm run build and node --test checks/workspace.test.js (1/1) passed.
- [x] Shared date picker. npm run build and npm test passed 29/29. Chrome at 375px checked leap day, time preservation, Escape, Clear and layout.
- [x] Already done default, Plan work and Mark complete. npm run build and node --test checks/events.test.js checks/workspace.test.js passed 4/4, including stale calendar data after reload.

### Workflow and overdue regression checks
- [x] Open work, cancelled stages, approval queues, future publication rejection, dated completion history, scoped and master reports. Synthetic cases in checks/events.test.js passed.
- [x] Chrome verified reminder and festival overdue exclusions, calendar date-only entry, filtering, existing creative upload failure and retry with one saved file and record. Evidence in checks/workspace.test.js.
- [x] npm run build and npm run lint passed. node --test --test-concurrency=3 checks/*.test.js passed 32/32, no skips. No live integrations tested.

### Unified Creatives workspace
- [x] Gallery, List and Files views, simplified entry, date and status selection, and client settings. Chrome smoke coverage in checks/workspace.test.js, checks/flows.test.js, checks/browser.test.js and checks/social.test.js. Synthetic desktop and 375px form previews reviewed.
- [x] Caption-only edit preserves hidden values and original file bytes. Publication archive and restore retains the link. Reminder preset persists on tasks. Verified by checks/workspace.test.js and checks/tasks.test.js.
- [x] npm run build, npm run lint and node --test --test-concurrency=3 checks/*.test.js passed (33/33, no skips). No live data migration or external writes.

### Daily workflow review, phases 1 through 7
- [x] Synthetic regression suite covering completion and overdue states, repeated creative entry, navigation, dashboard filters, calendar changes, payments, reporting and offline reload. `node --test --test-concurrency=3 checks/*.test.js` passed 39/39.
- [x] Checked 18 synthetic routes at 375px for document overflow and browser errors. After hiding the missing media shortcut offline, `npm run build`, `npm run lint` and `node --test checks/daily.test.js` passed (4/4).
- [ ] Live operator verification of historical entries and external calendar integration remains outside these synthetic checks.

### Manager-controlled team workspace
- [x] Synthetic Chrome test in checks/daily.test.js creates a member, creates a follow-up task with an assignment and selects a calendar member. The invalid member check rejects a client ID.
- [x] Synthetic API test in checks/daily.test.js verifies rollback of a repeated item, bulk assignment, completion, revision preservation and access to earlier saved versions.
- [ ] Verify live operator workflow after deployment. Google writes and client media remain outside test scope.

### Design and interaction verification
- [x] Regression suite with synthetic records passed 42/42 via `node --test --test-concurrency=3 checks/*.test.js`. Includes retained captions after batch completion, sidebar controls, insights, reduced motion and a direct date-only shortcut.
- [x] Final CSS pass for status contrast and phone navigation checked by `npm run lint`, `npm run build` and isolated Chrome previews of nine screens at 1366 × 820 light and 375 × 820 dark. No document horizontal overflow or date-picker overflow measured. The phone calendar list begins at 544px.
- [ ] Physical-device and live operator acceptance remain unverified.

### Creative form validation
- [x] Build and formatting checks passed. All 18 tests passed with `node --test --test-concurrency=2 checks/daily.test.js checks/workspace.test.js checks/events.test.js`. Covered missing fields, focus, future dates, link validation, preserved caption and selected media, linked save after correction, and suppression of dependent errors.

### Compatibility checks
- [x] Launcher and safety tests passed 2/2. Three targeted daily browser/API cases passed after rebuilding, including a missing API version, Retry, invalid creative rollback and draft recovery with a file.
- [ ] Confirm the operator draft is safe before replacing the old running process.
