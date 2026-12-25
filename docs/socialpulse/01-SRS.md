# SocialPulse — Digital Marketing Workspace
**Software Requirements Specification (SRS)**  
Version 1.0 · 25 December 2026  
Product owner: Sathyabalan, Project Manager, PS Digitise

## 1. Product vision

Convert the existing SocialPulse hobby project into a personal, local-first digital marketing operations workspace. It must replace scattered Obsidian notes and folders with one searchable system for managing clients, storing actual media, planning content, recording completed work, tracking deliverables, and presenting professional progress reports to the CEO.

SocialPulse is a planning, storage, tracking and reporting system. Publishing remains manual through Meta Business Suite, YouTube Studio and other external tools. It must not post to social media automatically in this release.

### 1.1 Users

- One primary authenticated operator: Sathyabalan.
- Designers, video editors and other contributors may be recorded by name, but do not require application accounts.
- CEO views the operator's interactive dashboard or exported PDF reports. No separate CEO login, client portal, or employee accounts are required.
- Future multi-user capability may be considered separately, but is not part of this scope.

### 1.2 Key operating principle

**Enter once, view everywhere.** A content record, task, note, campaign or other activity is stored once, then displayed consistently in the client workspace, timeline, calendar, search, reminders and reports where appropriate. A client calendar is a filtered view of the same records as the master calendar, not a duplicate calendar database.

### 1.3 Launch success criteria

The operator can: (1) add a client; (2) upload a real poster or reel and create its content record; (3) assign a planned date and reminders; (4) record revisions and approval; (5) mark it published manually and enter links; (6) view it in the client's history and calendar; and (7) produce an accurate client or all-client PDF report. These steps require no duplicate entry.

## 2. Confirmed scope and exclusions

| In scope | Explicitly excluded for this release |
|---|---|
| Client profiles, contacts, brand details and service contracts | Multi-user/team permission management and client login |
| Posters, reels, blogs/website content, shoots and other marketing activities | Automatic social media posting and social publishing queues |
| Content planning, revisions, approval tracking and published history | Social-account publishing OAuth/token setup |
| Permanent media storage and flexible storage backends | Dedicated SEO module, keyword rankings, backlinks or SEO integrations |
| Configurable content workflows | Advertising campaign creation/optimization through APIs |
| Client timelines, master and per-client calendars | Full advertising analytics/API integration |
| Notes, action items and requirements | Full accounting, invoice generation, or payment processing |
| Basic campaign and payment tracking | Actual Microsoft Power BI integration |
| In-app reminders and one-way Google Calendar synchronization | Two-way calendar sync |
| Power BI-style visual reports and PDF export | Native desktop/mobile app development |
| Installable PWA, local hosting and offline record editing | Public SaaS or a multi-tenant agency product |

## 3. Functional requirements

### FR-01 — Client management

Create, edit, archive, search and open client profiles. Each profile supports:
- Company name, logo, industry and description.
- Contact person, phone, email, website, and social account URLs/handles.
- Brand assets, colours, fonts, brand guidelines.
- Services provided, contract start/end dates, renewal reminders.
- Monthly delivery targets by content type, e.g. number of posters and reels.
- Advertising budgets and basic payment status.
- Client requirements, notes and related files.

Account links are informational, not publishing connections. Never store social account passwords in ordinary client notes. Archived clients retain historical records and files; permanent deletion must be explicit.

### FR-02 — Dedicated client workspace

Opening a client displays the following views using linked records:

| View | Purpose |
|---|---|
| Overview | Client details, target progress, upcoming activities, pending approvals, contracts |
| Timeline | Chronological history of the actual work and key events |
| Calendar | All dated activities for that client, including historical and upcoming content |
| Content | Posters, reels, website/blog content and production records |
| Media | Originals, versions, previews, cover images and downloadable files |
| Campaigns | Basic advertising campaign details and changes |
| Notes | Requirements, feedback, meeting notes and attachments |
| Reminders | Due dates, follow-ups and alerts |
| Billing | Payment records, balances and dates |
| Analytics | Client-specific operational progress and social performance |

The timeline is a mandatory first-class feature. It must support date-range and activity-type filters. Show entries with meaningful dates, activity types, captions/summary, status, relevant previews and links to the underlying record. Include content created, uploaded, approved, published, completed, client feedback/notes, shoots, campaigns and other relevant work events. Do not confuse a planned posting date with an actual publishing event. Record actual timestamps for completed work. Timeline should avoid duplicate entries for routine technical changes; significant changes can be captured as lifecycle events.

### FR-03 — Content and marketing activity records

Create records for posters, reels, videos, website/blog content, video shoots, festival planning and other marketing activities. Each content record supports:
- Client, title, content type, description, caption and hashtags.
- Original files, thumbnail/cover images, and multiple creative versions.
- Social platforms; planned publish date/time; actual publish date/time; per-platform published URLs.
- Designer/video editor name (informational, not a required account).
- Configurable workflow status, client approval status, feedback and correction history.
- Performance data: views, reach, likes, shares and other available engagement measures.
- Related notes, requirements, tasks and reminders.

Allow an initial draft without a file or date. Adding a date causes the record to appear on the relevant calendars. Files can be attached later. Record publishing manually, without contacting a social platform. For cross-platform posting, maintain each platform's URL and publication outcome rather than assuming all channels are published together.

### FR-04 — Customizable workflow and tasks

The user can define, rename, reorder and add statuses; remove a status only after handling records using it. Provide a practical initial workflow (proposed default): Idea → In production → Internal review → Client review → Corrections → Approved → Scheduled → Published.

Support actionable tasks for:
- Content creation or correction, review and deadlines.
- Video shoots, meetings, festival planning and other activities.
- Notes converted into tasks or reminders.

Task fields: title, client, related content or campaign (optional), status, priority, date/time, completion date and notes. Workflow-specific status labels are editable, but map statuses to stable categories (e.g. planned, active, review, approved, scheduled, published, completed, cancelled) so reporting remains consistent. Completion and publication dates are recorded explicitly.

### FR-05 — Permanent media library

Files are retained as first-class assets, not discarded after publishing. Support:
- Actual JPG/PNG/WebP and video files, relevant attachments, originals, thumbnail/cover files and versions.
- Preview images and playable videos; download the unmodified original.
- Search/filter by client, type, dates, associated record, version and filename.
- Organization by client/year/month; storage usage dashboard.
- Drag-and-drop upload, progress/error messages, and the ability to attach files to content and notes.
- Flexible storage configuration: local filesystem initially, extensible adapter for server or cloud storage later.

Keep binary files outside the relational database. Store metadata (unique ID, client, file name, MIME type, bytes, storage key/backend, dates, version relationship, links) in the database. Preserve originals when generating thumbnails or transcoded previews. Use durable storage for approved/published assets. The old scheduler's media cleanup, if retained, may remove only explicitly marked temporary files, never archived originals or versions. File deletion must warn about affected references and require confirmation.

Automatic duplicate detection and automatic backups were not selected as requested features. Nevertheless, a documented, on-demand backup and restore mechanism is strongly recommended before production use because all client data is local.

### FR-06 — Master and per-client calendars

- Unified calendar for all clients, plus client-filtered views.
- Day, week, month; client colours; filter by client, type and status.
- Date-linked records appear automatically and can be opened directly.
- Drag-and-drop changes the underlying record's planned date, not just a visual event.
- Show current, historical and future activities including posts, reels, shoots, meetings, contract/payment deadlines and other relevant tasks.
- Clearly distinguish planned vs actual dates and overdue vs completed items.
- Indian festival and special-day calendar with optional reminders; dates should be editable and reviewed each year, including regional and movable holidays.
- Use Asia/Kolkata as proposed default timezone; persist timestamps consistently.
- Ordinary recurring post schedules and automatic next-date suggestions were not selected; next dates can be entered explicitly.

### FR-07 — Reminders and notifications

Configurable relative or fixed-time reminders, accessible from the dashboard and a notification centre. Required triggers:
- Planned publication and content creation deadlines.
- Pending approvals, overdue tasks and missed publication dates.
- Client payment dates, contract expiry/renewal.
- Upcoming festivals, monthly deliverables at risk/not achieved, weekly/monthly report preparation.
- Custom reminders attached to a client, note, task or content record.

Provide in-app notifications and Google Calendar notifications. Support read/dismiss and a practical reschedule/snooze behaviour (proposed). Deduplicate repeated notifications and update/cancel reminders when the underlying date changes. A reminder is not a publishing job.

### FR-08 — One-way Google Calendar synchronization

SocialPulse is the authoritative source. A user-authorized Google Calendar integration creates/updates/deletes corresponding events when selected dated records change, with stable source/event IDs, sync status, and retry handling. Google Calendar changes do not overwrite SocialPulse. Use dedicated calendars or explicit calendar selection, least-privilege permissions and secure token storage. Keep a manual .ics export as a proposed fallback. Allow user to select which activities should sync, to avoid clutter or exposure of private details. Calendar notification timing should be configurable for synced events.

Internet connection, valid authorization and a running sync process are required. Local events remain usable offline; pending updates synchronize when connectivity/process returns. Google Calendar reminders can work for events already synced, according to Google's settings; an offline or powered-off PC cannot send new remote updates.

### FR-09 — Notes, requirements and feedback

- General client notes; dated meeting notes; change requests and client-specific requirements.
- Content-specific review/feedback; attachment of reference images and documents.
- Rich text supporting headings, lists and checkboxes.
- Pin important notes; search across clients; chronological activity history.
- Turn a note or selected action item into a linked task/reminder without retyping the entire note.
- Store feedback/approval status manually; no external approval portal required.

### FR-10 — Basic advertising campaign tracking

Store client, campaign title/objective, platform (Google Ads/Meta Ads), planned dates, budget, status and general notes. Optionally link creative files, landing page URLs and follow-up tasks where helpful. Campaign launches, pauses and other meaningful updates appear in client timeline/calendar when dated. Budgets and statuses can appear in the CEO dashboard.

No campaign creation or management via advertising APIs, no automated optimization, and no complex automatic CPC/CPA reporting. Do not represent manually entered budgets as actual spending unless independently recorded and labeled.

### FR-11 — Basic contract and payment tracking

Maintain contract dates, expected payment amounts, due dates, payment status and actual payment records. Compute outstanding balances from tracked amounts and payments; distinguish scheduled, overdue, paid and partially paid items. Include dates in reminders and client views. Proposed default currency INR, configurable where necessary. No invoice generation, accounting ledger, bank connection, payment initiation or tax/accounting automation.

### FR-12 — Social performance data

Provide manual entry and CSV/Excel imports initially. Support platform, post link/ID, reporting period or snapshot date, views, reach, likes, shares and other explicitly recorded metrics. Preview imports, validate dates/numbers and map clients/content; flag unmatched or duplicate records before committing. Preserve time-stamped snapshots for comparison. Optional read-only API-based analytics can be evaluated in a future release, and must remain separate from publishing permissions.

Do not treat absent values as zero. Avoid summing non-comparable platform reach or confusing cumulative metrics with interval totals. Include source and snapshot date so reports communicate which metrics are manual/imported.

### FR-13 — CEO dashboard and PDF reporting

A Power BI-style interactive dashboard implemented inside SocialPulse (not Microsoft Power BI). Include:
- Active clients and client-wise progress comparison.
- Posters/reels delivered this month, targets vs actual deliveries by content type.
- Planned vs published content, pending approvals, overdue activities.
- Views, reach and engagement when data has been recorded.
- Active campaigns and tracked budgets.
- Client payment/outstanding balances, contract renewals.
- Monthly/quarterly operational and performance trends.
- Recent published creative previews.

Filters: client and date range, type, and other relevant dimensions. Allow rearrange/enable/disable dashboard widgets. Provide clear denominators, periods and labels; do not invent performance for records with missing data. Reports support client-specific or all-client scope and export to PDF with charts, tables, summary, reporting period and optional creative previews. PDF export should respect active filters. No mandatory CEO login or Power BI integration.

### FR-14 — Global search, imports and productivity

- Quick-add from any page (client/content/task/note/reminder).
- Global search across client names, content metadata, notes, campaigns and media filenames; link results to their source.
- Keyboard shortcuts and command palette (Ctrl+K).
- Drag-and-drop uploads.
- Bulk import/export of structured records. Preview mappings and errors; do not overwrite existing records silently.
- A durable media-aware export/backup format is recommended; CSV exports alone do not contain binary assets.

## 4. UX specification

Premium Apple-inspired visual direction, not a visually indistinguishable copy of any proprietary software. Design priorities: refined typography, comfortable whitespace, readable data, obvious actions, consistent components, restrained animation and clear status labels. Include light and dark modes, responsive desktop/mobile layouts and accessibility (keyboard access, labels, contrast & focus states).

Proposed navigation: Overview · Clients · Content · Calendar · Media · Tasks & Reminders · Campaigns · Notes · Reports · Settings. Client workspace is central. Dashboard is operational by default; CEO report mode is a clean, presentation-appropriate view. Calendar and media library should be reachable within one click from a client.

## 5. Proposed technical architecture (subject to code audit)

### 5.1 Refactoring strategy

User selected a new frontend while reusing valuable backend components. Preserve an untouched copy or Git branch of the existing project. Assess actual code and database migrations before committing to specific reuse. Reuse authentication, Express structure, tenant/client records where appropriate, media primitives, scheduler utilities and existing data where sound. Remove or disable automatic publishing, platform tokens, queue jobs and associated UI from the active application; preserve archival source separately if valuable. No social publishing capability should run accidentally.

Suggested stack:
- Frontend: React + Vite + TypeScript, Tailwind CSS and reusable UI components; calendar library and chart library selected after checking licences and fit.
- PWA: service worker + application shell cache + IndexedDB for local record cache and pending edits. No claim of fully offline real-time media access.
- Backend: Node.js + Express, REST APIs and scoped input validation; explicit notification/sync worker.
- Database: SQLite in WAL mode on the local machine (reuse schema only after audit), with migrations, foreign keys and transactional writes.
- Files: initially a persistent local directory, independent from source tree and temporary uploads, with a storage adapter abstraction.
- Google Calendar: authorized, one-way integration with durable sync queue.
- PDF export: print-ready report rendering from the same dashboard data models.

Current archive includes SQLite and PostgreSQL-related code, but runtime compatibility and integrations have not been verified. Do not assume existing implementation is production-ready.

### 5.2 Conceptual data model

- Client → Contacts, SocialAccounts (profile URLs), ServiceContract, MonthlyTarget, Payment.
- Client → ContentItem → ContentPlatformPublication, AssetLink, ContentFeedback, WorkflowEvent, MetricSnapshot.
- Client → Activity/Task, Note, Campaign, Reminder; activities may link to content, notes or campaigns.
- Asset → AssetVersion, StorageLocation; attach assets through relationship records.
- Workflow → Status definitions (stable reporting category & display order).
- TimelineEvent → source entity type/id, meaningful event type, event date, summary.
- CalendarEventSource → source ID and date mapping (derived from authoritative records).
- CalendarSyncMapping → source/event IDs, sync status, last error and update timestamp.
- PendingSyncOperation → operation ID, entity version, retry status (offline and calendar integrations).
- Settings → display theme, timezone, storage config, dashboard layout, notification defaults.

A client ID must scope all owned records correctly. A common calendar/timeline projection should unite dated records rather than maintaining independent duplicates.

### 5.3 Local-first operation and security

Local hosting on the user's computer is the primary deployment. App should start reliably, have a documented run command and use a configurable local data location. If the local backend runs, operations need no internet except cloud services. If the backend is unavailable, cached PWA records can be edited offline and queued in IndexedDB; reconcile when it returns. Show pending edits, sync failures and conflicts; use record version checks and deterministic deduplication. User selected offline record editing, not full offline media transfers. Media access depends on what has been cached or remains available locally. Never silently discard pending edits.

Local HTTPS/trusted origin and PWA/browser support affect installability and mobile use. Access from mobile over LAN or remote access is not implied by a local-only deployment and would need separate network/security configuration. Reminders that depend on the local process cannot fire while it is stopped or the computer is off, except already-synced notifications managed externally.

Authenticate access; bind development/local mode to loopback by default. Protect sensitive client and billing data, validate file types/sizes, keep files private, avoid storing secrets in code/archives, and exclude .env/database/media from public repositories. Use OS-level protection and documented data export/backup and restore. Google tokens must be securely stored and revocable. Audit/log key operations without logging client secrets.

## 6. Proposed incremental implementation roadmap

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| 0 | Source audit, backup, migration plan, disable publishing | Existing data preserved, no auto-posting execution |
| 1 | UI foundation, local app setup, clients and custom workflows | Create/edit clients; open responsive workspace; statuses editable |
| 2 | Content records, persistent media and versioning | Upload poster/reel, download original, preserve across restarts |
| 3 | Client timeline, master/client calendar and tasks | Same records appear in timeline/calendar; date drag changes source |
| 4 | Notes, feedback, reminders and Google Calendar sync | Note→task; approval feedback; alert; one-way update verified |
| 5 | Basic campaigns, contracts, billing and target tracking | Correct totals, dates, status and client reporting |
| 6 | Metrics entry/import, dashboard and PDF reports | Filtered dashboard and matching PDF with honest data provenance |
| 7 | PWA, offline editing improvement, export/restore and release validation | Offline edits survive reload; sync recovery; PWA install; end-to-end tests |

Order is proposed, not a user-approved schedule. PWA architecture and offline data contracts should be designed early, even if the full offline tests occur later.

## 7. Acceptance scenario

1. Add WoodRock Traders and Cake Day as clients with approved brand/contact details and monthly targets.
2. Create a WoodRock reel draft for a planned date; upload a real video and cover. It appears in the master and WoodRock calendars, not Cake Day's.
3. Save a revised video as another version. Both files remain accessible, including the original.
4. Record client feedback and approval; reschedule via calendar drag-and-drop. A single record changes everywhere and the relevant reminder/synced event updates.
5. Mark the item published manually and enter each actual platform URL/date. Its meaningful event appears in the client timeline. The delivered count follows the defined counting rule.
6. Add a note with a task and reminder, plus a campaign and payment due date. Their relevant dates and history appear in the client workspace.
7. Enter/import performance snapshots. View filtered progress and export a matching client PDF.
8. Restart the application and verify records/media persist. Edit a cached record offline when the backend is unavailable, then reconnect; the queued edit is synchronized once, or a conflict is clearly shown.
9. Confirm automatic posting cannot execute and that temporary cleanup cannot delete archived media.

## 8. Decisions to confirm during implementation, not blockers for this SRS

- Whether delivered count means each unique creative or each platform publication; proposed default: unique delivered creative, platform totals separate.
- Exact report PDF branding and whether sensitive payment data is included in CEO reports by default; proposed: configurable sections.
- Specific file limits and available disk budget; no fixed unlimited-storage promise.
- Media storage providers beyond local disk; local first, adapter-ready later.
- Exact festival data source/maintenance procedure.
- Default reminder lead times, target shortfall threshold and monthly report definition.
- How to import original Obsidian records/media; only import media that is actually available, not missing embedded files.
- Backup cadence and restore location.
- Final visual library and existing backend migration strategy after code audit.

**Status:** Requirements interview completed. This document is a specification and proposed architecture, not a claim that features have already been built or tested. No changes have been made to the original codebase.
