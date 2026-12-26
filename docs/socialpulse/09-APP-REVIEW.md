# SocialPulse page-by-page review

Reviewed build `e653e69`. The observations below describe that build. The six initial issues were addressed in Phases 9–15. See the [implementation checklist](06-IMPLEMENTATION-CHECKLIST.md) for delivered scope and verification. Other UX ideas remain suggestions.

## Scope and evidence

All 21 existing regression tests passed. The additional audit probes below found cases outside those tests. I opened 20 views in isolated Chrome at 1366 × 800 and 375 × 800 using synthetic clients, creatives, publication links, payments, reminders and tasks. None opened blank or caused document-wide horizontal overflow in that sample. This does not cover every dialog, file, long text value, browser or device. I reviewed the related UI and server logic. I did not write to the live workspace, connect a live Google account or test delivery of external messages.

**Tested** means I reproduced the observation in Chrome or against the isolated local API. **Code** means the implementation shows this behavior or risk. **UX** is a proposed improvement. P1 covers incorrect records, misleading totals or missed work. P2 covers workflow friction and confusing behavior. P3 covers lower-impact polish.

## First fixes and acceptance checks

- [x] **P1 · Payment ownership.** Start Record received on client A's ₹4,000 due, then switch to B. A's amount and purpose remained after the bill link disappeared. Lock the client when starting from a bill, or reset all dependent values and attachments. Verify B cannot accidentally inherit A's proof, amount, purpose, currency or next-payment details. No incorrect payment was submitted during the test.
- [x] **P1 · Currency units.** A campaign budget stored as 20000 produced INR 200.00 in the report. Billing accepts 20000 as ₹20,000. Campaigns explicitly ask for minor units, but the mismatch invites a 100× entry error. Use rupees and a live preview in both forms. Verify 20000 and 0.50 round-trip correctly. Preserve existing stored amounts.
- [x] **P1 · Archive consistency.** With one live reel, three links and one archived creative with a published link, Overview displayed 1 creative, 2 published creatives and 4 posts. Reports showed 1 delivered and 3 posts. Define one active-content rule, retain history, and verify archive and restore across directory, profile, calendar and reports.
- [x] **P1 · Metrics integrity.** A CSV with nonnumeric views reached the import confirmation with views set to null. Reject the row with column and row number. Retain real zeros and intentional blanks. Never silently turn invalid measurements into missing ones.
- [x] **P1 · Deadlines.** The same sample showed 3 overdue on Dashboard and 2 in Reports. The overdue payment was absent from the report count. Decide which items belong in each total, label the categories and open the matching filtered list from each count.
- [x] **P1 · Recovery.** JSON export is a records extract. It omits files and receipts, includes seeded workflows, and can exceed the upload limit. Label it accordingly. Show full snapshot status separately and verify restoration only in a disposable workspace.

## Findings by page

### 1. Dashboard
- **Tested / P1** Overdue counts differ from Reports as described above. A past reminder is excluded from overdue work. Dismissing an alert is not the same as finishing the underlying work.
- **Code / P2** Today, Overdue and Coming up stop at eight entries without indicating how many are hidden. Summary buttons open general pages without reproducing the count's filter. Delivered this month uses the whole month while Reports defaults to month-to-date.
- **UX** Add View all with the hidden count. Carry date, client and status filters into the destination. Split overdue work from money due.
- Evidence in `web/Home.tsx`, `web/Reports.tsx` and `src/events.js`.

### 2. Clients directory
- **Code / P1** Directory totals count published links independently of whether the parent creative remains active. Archived clients also remain in the main client selector and some creation forms.
- **UX** Show archived identity clearly and exclude archived clients from new-work choices by default. Keep restore available. Label totals with the period or All time.
- Evidence in `web/Workspace.tsx` and `web/main.tsx`.

### 3. Client overview and profile editor
- **Tested / P1** Published creatives can exceed active creatives. An old reminder also remained in Work due. **Code** Work due includes planned rows without a completed flag, while reminder rows have no completion field.
- **Code / P2** Recent creative order is based on the last published link. Drafts without links have an empty sort date. Bare social handles are plain text, and multiple WhatsApp buttons can look identical.
- **UX** Use creation date for unpublished drafts, label the date source, identify the phone beside each action and provide Copy handle. Keep profile edits separate from the read view.
- Evidence in `web/Workspace.tsx`, `web/SocialProfiles.tsx` and `web/ClientTools.tsx`.

### 4. Calendar
- **Tested** The three links on a single reel published on one day appeared as one card. Preserve this.
- **Code / P2** Grouped posts with different posting times lose the displayed time. Previous month sets the selected day to the last day of that month. Switching to Day can therefore land on an unexpected date. A renamed workflow can still appear as its internal ID.
- **UX** Show a time range or “Multiple times”, offer Today and provide a touch-friendly Reschedule action alongside drag and drop.
- Evidence in `web/Agenda.tsx`, `web/projection.ts` and `src/events.js`.

### 5. Timeline
- **Code / P2** A task's current status and checklist count are applied to past events. An old Planned entry can read as completed. Reopening removes the current completion timestamp from the reconstructed timeline.
- **UX** Distinguish current state from event history. Retain completed and reopened events in history while keeping one same-day calendar card.
- Evidence in `src/events.js` and `web/projection.ts`.

### 6. Content
- **Code / P2** Creative type is free text, while targets and report filters compare exact values. Workflow and approval are separate, so contradictory combinations are possible. The details view chooses one primary asset even when several files exist.
- **UX** Suggest existing creative types, warn about conflicting statuses and add an attachment gallery with a chosen cover. Identify pending uploads and link-only records.
- Evidence in `web/main.tsx`, `web/Creative.tsx` and `src/report.js`.

### 7. Publications
- **Code / P1** The multi-link form checks duplicate URLs within a creative, while direct publication creation and editing do not enforce the same rule. Duplicate rows can inflate publication counts even when calendar badges look correct.
- **UX** Use a shared duplicate check and link to the existing record. Show one creative heading with editable platform rows, outcomes, times and links.
- Evidence in `web/main.tsx`, `web/Creative.tsx` and `src/store.js`.

### 8. Media
- **Code / P2** The drop area uses only the first dropped file. Month grouping uses UTC timestamps, so uploads just after midnight in India can appear in the previous month. Storage usage includes retained files and payment proof even though the media grid excludes proof.
- **UX** Show the selected file count and per-file result, use India dates, display KB/MB and separate active, retained and payment-proof storage. Group revisions under the original.
- Evidence in `web/main.tsx` and `src/assets.js`.

### 9. Tasks and personal checklists
- **Tested** Personal checklists stayed separate from client records in the regression checks. The popup supports completion, reopening and autosave.
- **Code / P2** Ordinary tasks require a client while personal checklists do not. The editor says blank rows will be skipped. Clearing the text of a saved item also removes it on save without an explicit removal action. Existing task ownership is fixed.
- **UX** Label the client requirement before Save, show the number of nonblank items, allow pasting multiple lines and provide Undo for Mark all complete. Add Open, Overdue and Completed views.
- Evidence in `web/Tasks.tsx` and `web/main.tsx`.

### 10. Notes
- **Tested / P1** Saving only a name returned “Invalid input: expected string, received undefined”. Type, date and body have no clear required-field guidance.
- **Code / P2** Creating a task from a note copies the body as description, including checklist syntax. The destination client can be changed even though the source link requires the original client.
- **UX** Default the date and type, identify each missing field, and offer Convert checklist to task with ownership preserved.
- Evidence in `web/main.tsx` and `src/store.js`.

### 11. Reminders and Google Calendar
- **Tested / P1** Weekly and Monthly report shortcuts both proposed today at 5 PM. Neither establishes recurrence. Archiving a client did not prevent alerts being generated for its active tasks.
- **Code / P2** The Google queue sends generic event kind, time and reminder offset. Two task events can be hard to tell apart. Live Google delivery was not exercised.
- **UX** Label one-time templates clearly, preview the next dates before enabling repetition, and let the user pause archived-client alerts. Keep Google titles private by default and explain the sync scope.
- Evidence in `web/main.tsx`, `src/alerts.js`, `src/calendar-outbox.js` and `web/Google.tsx`.

### 12. Festivals
- **Code / P2** Presets always use the current year, including dates already past. The same client and day can be added repeatedly.
- **UX** Offer the next occurrence with a year selector and duplicate warning. Preserve the manual review of movable dates.
- Evidence in `web/main.tsx` and `src/store.js`.

### 13. Campaigns
- **Tested / P1** Campaign budget units differ from Billing. General record views also show the raw stored budget.
- **UX** Use the same currency entry and display helpers as Billing. Show linked tasks, completion state, dates and remaining work together. Flag an Active campaign past its end date.
- Evidence in `web/main.tsx`, `web/Creative.tsx` and `src/report.js`.

### 14. Contracts
- **Code / P2** End before start is rejected, but renewal timing is independent. End and renewal can produce two alerts for the same date. Viewing a contract does not offer a direct renewal workflow.
- **UX** Explain renewal versus end, preview the reminders, and offer Renew with previous terms retained in history. Warn about surprising dates without forbidding legitimate early renewal.
- Evidence in `src/store.js`, `src/events.js` and `web/main.tsx`.

### 15. Monthly targets
- **Tested / P1** A target for “reel” counted zero against a delivered “Reel”. The form says 30 minutes by default while the event uses 4,320 minutes (three days). Incomplete entries returned a generic validation error.
- **UX** Reuse creative type choices, normalize matching, show the actual reminder lead and preview which deliveries qualify. Check for duplicate targets after normalization.
- Evidence in `src/report.js`, `src/events.js`, `web/main.tsx` and `src/store.js`.

### 16. Billing and payment proof
- **Tested / P1** Switching clients on Record received preserved another client's amount and purpose. **Code** Changing the client only clears the selected bill. A selected proof or next-payment values can remain.
- **Code / P2** A separate payment does not automatically settle a due. Text mentioning a balance does not create one. Proof can be added and downloaded but has no correction action in history.
- **UX** Preview the client, applied amount and remaining balance before saving. Warn when a separate receipt resembles a due. Offer reversible proof removal or replacement. Never infer financial records from free text.
- Evidence in `web/Payments.tsx`, `web/main.tsx` and `src/assets.js`.

### 17. Reports and PDF
- **Tested / P1** The overdue discrepancy and archived-creative discrepancy affect comparisons. **Code** Some cards are current snapshots while others follow the selected period. The creative-type selector includes types outside the chosen client.
- **UX** Separate “In period” from “As of today”, label all totals, include zero-delivery months and offer the underlying records for each count. Preview the client, reporting period and billing inclusion before printing.
- Evidence in `web/Reports.tsx` and `src/report.js`.

### 18. Metrics
- **Tested / P1** Invalid CSV numeric text became null in the import preview. **Code** The manual form captures fewer metric fields than the report can display.
- **UX** Validate each value before preview, identify missing versus zero, offer platform-specific fields and show the previous measurement for comparison. Never total cumulative snapshots without a defined rule.
- Evidence in `web/Reports.tsx`, `web/main.tsx` and `src/store.js`.

### 19. Settings and workflows
- **Tested / P2** Renaming Draft to Needs prep changed the workflow list, but the planned event status remained Draft. **Code** The event uses the workflow ID directly. Equal workflow positions are possible.
- **UX** Resolve the current display name everywhere, provide explicit ordering and show affected creatives before archiving a workflow.
- Evidence in `src/events.js`, `src/store.js` and `web/Agenda.tsx`.

### 20. Import, export and backup
- **Tested / P1** Previewing the same 20 exported records in their source workspace produced 20 Existing record errors, consistent with create-only import. **Code** Fresh workspaces also seed workflow IDs. JSON export has no media bytes, receipt files or revision history. Import is capped at 1 MB and 500 records. One allowed 2 MB logo can exceed that file limit by itself.
- **UX** Clearly distinguish Export records, Import new records and Full backup. Show the last verified snapshot, provide a restore rehearsal, and replace raw JSON previews with row-level errors and a valid/invalid summary.
- Evidence in `web/Reports.tsx`, `src/api.js`, `src/store.js` and `scripts/snapshot.js`.

## Across pages

- **Search and scope.** In a scoped task page, searching returned a personal task under the explicitly global results heading. The same input also filters the current page. Default to local results with a separate Search everywhere action. Show client names, archive status and record type beside results.
- **Navigation.** Sidebar navigation clears the client. Inside a client workspace, Tasks and Reminders are under More. Preserve client context for everyday navigation and provide a distinct All clients action.
- **Unsaved changes.** Escape or Cancel can discard partially completed forms. Warn on dirty forms and keep recoverable drafts, especially for payment notes and multi-link creatives.
- **Offline conflicts.** The current comparison shows complete JSON objects and offers whole-record replacement. Show changed fields and image previews instead, with an explicit choice for each conflict.
- **Accessibility.** Give form errors a field association, ensure the label explains each icon action, and check keyboard navigation, focus return and contrast in both themes before release.

## Suggested sequence

1. Protect payment ownership, currency entry and metric imports. Clarify backup versus export.
2. Reconcile archive handling, target matching, overdue definitions and publication deduplication.
3. Improve reminders, notes, errors and task conversion. Retest all scoped and global views.
4. Refine navigation, media, report drill-down and mobile workflows. Keep previously excluded features outside this work.
