# UX, interaction and reporting design

## Visual direction
Original Apple-inspired interface: clear hierarchy, restrained use of color, polished typography, roomy but efficient panels, subtle depth and motion, readable neutral backgrounds, no imitation of an existing proprietary app. Light/dark theme tokens with contrast-tested text, focus outlines and status labels. Prioritize actionable information, not filler badges, decorative headings, or generic marketing copy. Support responsive desktop (primary) and mobile PWA views; use responsive grid, accessible dialog/drawer, tables with compact mobile alternatives. Use consistent icon family. Rich media previews show actual files, not placeholder image when a file exists.

## Navigation and interaction map

| Route concept | Main content and actions |
|---|---|
| Overview | Today/upcoming, overdue, approvals, active clients, current target progress, recent creatives; quick add, search, reminder bell |
| Clients | Searchable cards/list, add/edit/archive, active vs archived, client logo/colour |
| /clients/:id | Profile header, Overview, Timeline, Calendar, Content, Media, Notes, Campaigns, Reminders, Billing, Analytics |
| Content | List, board by custom status, filters, creation/edit form; asset versions, captions, platforms, approval, dates, publication history, performance |
| Calendar | Month/week/day, client filters/color legend, planned/actual distinction, overdue/completed; add/edit/drag |
| Media | Client/year/month view, image/video grid, type/date filters, preview, download original, versions, storage usage |
| Tasks & Reminders | Today/upcoming/overdue views, priority, linked source, read/dismiss/snooze proposed |
| Notes | Per-client/general notes, pin, search, rich text, attachments, note-to-task, history |
| Campaigns | Basic client/campaign view, dates, budget, status, notes |
| Reports | CEO mode, charts/table/media, filters, widget configuration, PDF export |
| Settings | Theme, timezone, workflow status builder, storage, Google Calendar, imports/exports, local backup instructions |

Global command palette Ctrl+K: search and direct navigation to client/content/note/task/reminder, quick add/populate client, actions only if available; keyboard accessible. Search results show type, client and meaningful match context. Provide responsive empty states with action, validation and error/retry UI. Do not display made-up counts or performance except clearly labeled synthetic demo data.

### Key workflow (no duplicate entry)
1. Open client, click Add content → choose poster/reel/blog/etc → title, planned date, optional files and caption.
2. Save → master and client calendars update, timeline gains meaningful creation event, upcoming/overdue count updates.
3. Drop revised creative into Versions; keep original, annotate feedback/corrections. Manual approval selection.
4. Change planned date by calendar drag or editor → update reminder/calendar sync.
5. Record published links/dates per platform manually; no network publishing; content history visible with previews.
6. Report shows the delivery once for unique creative and separately counts platform publications (proposed counting rule).

### Client timeline — high-priority feature
- Default newest first and date groups; timeline is one central tab, available one click from client.
- Entries include readable time/date, event type, title/outcome, source status, asset preview and click-to-open record.
- Filter by content, publication, task, note/feedback, shoot, campaign, contract/payment, date range. Differentiate planned vs occurred; timeline of work completed is not a list of upcoming events.
- Created/updated/approved/published events should be meaningful; background technical updates don't spam it.
- Per-client calendar shows **all** relevant dates (past and future) from the same canonical sources. Other client data must not leak into the projection.

### Dashboard/report calculations (proposed conventions)
These operational definitions are proposed until user confirms final counting rule. Report should state the basis (date range, client, count metric and source). Use a half-open range in configured timezone, and don't use rounded chart labels as calculations.

| Metric | Definition |
|---|---|
| Active clients | Count clients with active status; archived clients excluded unless report explicitly includes them |
| Planned content | Distinct content items whose planned publishing date falls in period |
| Delivered content | Distinct content IDs whose first factual publication/explicit delivery date falls in period (unique creative = 1); never count approval alone as published |
| Platform publications | Count distinct publication records with actual published date in period (separate from creative count) |
| Monthly target progress | Unique delivered count / configured target for same client/content type/month; show N/A when no target or target is zero, not fabricated 0% |
| Pending review | Items in stable review category or explicit approval pending; distinguish Corrections from approved |
| Overdue | Open scheduled activities with past due date and not complete/cancelled; don't label historical completed tasks overdue |
| Active campaigns | Count active locally tracked campaigns; budget totals by currency, not spend |
| Payment outstanding | Tracked obligations minus allocated payments; partial/overdue separate, each currency independently; define whether report is as-of or period |
| Contract renewal | Upcoming explicit renewal/expiry dates within selected horizon |
| Views, reach, likes, shares | Show stored snapshot value + snapshot/period/source; do not duplicate cumulative values or count unknown as zero; platform-specific reach totals should be labeled non-unique if comparable at all |
| Recent creatives | Actual saved original/preview tied to confirmed published records |

Charts: target vs actual grouped bars by client/type, planned/published comparison, period trend line, status breakdown, platform performance with source/date, upcoming renewals/payment table. Avoid chartjunk; data tables remain inspectable. Widget positions and filters persist per operator. Show N/A/not configured for missing data.

## PDF report
CEO-facing report design: compact title, date range and client/filter context, key operational metrics, chart/table breakdown, trends and optionally recent creatives. Keep numbers consistent with dashboard data endpoint, avoid excessive text, page breaks and clipping, readable fonts and light print styling. Private billing can be included/excluded via a report setting (proposed). No need for Microsoft Power BI. Export works locally without social APIs. Show generation errors rather than claiming success. Test PDF output opens and matches filtered data.
