# Architecture and implementation contracts

This is a proposed engineering design. Reconcile with repository reality during Phase 0 and record justified changes. SRS and scope guard control scope.

## Local-first deployment

```text
 React + TypeScript PWA (Vite build)
  | UI query cache + IndexedDB records and mutation outbox
  | authenticated same-origin HTTP /api/v1
  v
 Node / Express app (loopback by default)
  | routes -> domain services -> repositories
  + SQLite WAL (versioned migrations, foreign keys)
  + private permanent media store / optional storage adapter
  + local notification worker (no social publishing)
  + Google Calendar sync outbox worker (optional authorized connection)
  + reporting projections and local PDF renderer/export
```

Single operator, multiple client records. Keep one local executable/dev flow per verified platform (Windows first). Same origin in production avoids avoidable CORS; Vite proxy in dev is acceptable. No mandatory Redis, queues, PostgreSQL, cloud account or paid subscriptions. Choose runtime compatible with node:sqlite or a tested SQLite alternative. Do not presume the legacy Node engine entry is sufficient.

## Suggested repository structure
Adapt naming to existing code; do not create unnecessary alias layers.

```text
src/
  server.js                # routes/start; no legacy publishing worker
  db/                      # migration runner, versioned SQL, repositories
  domains/                 # client, content, assets, tasks, reminders, reports
  media/                   # persistent adapter, preview jobs, validation
  integrations/calendar/   # Google-only sync adapter/outbox
  middleware/              # auth, error response, validation
  workers/                 # local reminders, calendar sync retries
web/
  src/
    app/                   # routes, layout, design tokens
    features/              # clients, timeline, calendar, media, notes, reports
    components/            # reusable UI primitives
    lib/                   # types, API, dates, offline outbox/sync
  public/                  # PWA manifest/icons
tests/                     # isolated integration & browser E2E
docs/socialpulse/
```

## Relational model (proposed)

Use stable UUIDs for new entities that may be created offline; retain mapping to legacy integer IDs. Store timestamps as UTC ISO-8601 consistently; date-only records stay date-only, with timezone context. Include created_at, updated_at, optimistic integer version and archived_at where appropriate. Required child foreign keys, indices on client_id and date/state fields, explicit deletion strategy; use archive for normal operations. Use money integer minor units, currency code. Store large files outside DB.

| Entity | Important fields/relationships |
|---|---|
| clients | id, name, logo_asset_id, industry, description, color, status |
| contacts & social_profiles | client_id, name/contact fields, platform/handle/profile_url (NO passwords/tokens) |
| client_services & brand_guidelines | client_id, service/type, branded colors/font fields, content/attachments |
| contracts | client_id, start_on/end_on, renewal_on, terms/reference, status |
| monthly_targets | client_id, period YYYY-MM, content_type, target_count, unique client/type/period |
| obligations & payments | client_id, due_on, amount_minor, currency, payment date/reference, allocation to obligation |
| content_items | client_id, title, content_type, description, caption, hashtags, workflow_status_id, approval_state, planned_at, completed_at; creator/editor name |
| content_publications | content_id, platform, planned_at optional, actual_published_at nullable, url nullable, state, unique per intended publication target as defined |
| workflows & workflow_statuses | scope, editable label/order, stable category, archived state |
| assets & asset_versions | client_id, title/kind; version_number, storage_backend/key, original_filename, MIME/bytes, checksum, created_at, previous_version_id; optional derived thumbnails |
| asset_links | asset/version_id plus related entity ID/type; use explicit FK tables or validated linking service |
| feedback & notes | client_id, content_id nullable, rich text, date, pinned, kind, links/assets |
| tasks/activities | client_id, source_link, title, kind, due_at, scheduled date/time optional, completion date, workflow/status, priority |
| campaigns | client_id, platform, objective, dates, budget_minor/currency, status, notes; no API credentials |
| reminders & notifications | client_id, source event/type, rule/offset or due_at, fingerprint, state, fired_at/read_at |
| metric_snapshots | client/content/publication_ID as applicable, platform, observed_at/period, views/reach/likes/shares optional, source, import_batch |
| timeline_events | client_id, entity/type/id, event_type, event_at, optional snapshot label; unique event identity |
| google_calendar_mapping & sync_outbox | selected_calendar_id, authoritative event ID, remote event ID, desired version, dedup key, state/error/next attempt |
| settings & widget_layouts | timezone, theme, notification config, storage choice, report widgets; credentials stored protected separately |
| mutation_log / legacy_map | operation_id, entity/version, applied outcome; old ID mappings and audit metadata |

Budget amount is not spend. Publication history is separate from editable workflow status. Asset version is separate from the content record's workflow.

## Core invariants and transactions

- One source record per activity. Derive calendar events from source fields and write meaningful timeline events transactionally with domain updates. An event has stable composite identity: entity_type + entity_id + event_kind (+ occurrence or publication ID when needed).
- Calendar filters are projections, not copies. Calendar drag changes the original planned field through domain API; read-only actual events are not draggable. Date update revises reminder rules/calendar sync entries atomically.
- Timeline records past lifecycle events independently of future plans, using event type, date and source link. Avoid duplicating history on retries or identical modifications.
- Client scope validated for every link; multiple clients remain isolated in filtered results even though same operator can access all.
- Asset originals immutable; preview generation reads originals and writes derived files only. Staged upload into temp location, validate and move atomically into configured archive, then finalize DB metadata. Reconcile interruptions via explicit staging reconciliation, never delete unclassified paths.
- Safe archive/delete: record references, confirm deletion, retain original history when archiving, reject traversal/symlink escape, use generated keys not user supplied paths. A preview/download endpoint checks authorization and supports video range requests. No public static archive folder.
- Report metrics derive from same canonical query/projection with explicit filters and counting rules; PDF exports must not recalculate inconsistent totals.

## Proposed API surface (examples; implement contracts rather than literal naming if repo differs)

Prefix /api/v1; JSON responses consistent; typed validation; use 400/401/404/409/422 for meaningful errors. Use multipart upload for media, paginated lists, stable filters, ISO format plus timezone/display rules, and return entity versions.

| Domain | Endpoints |
|---|---|
| Health/auth | GET /healthz, GET /readyz, POST /auth/login, POST /auth/logout, GET /auth/me |
| Clients | GET/POST /clients, GET/PATCH /clients/:id, archive/restore action, related contact/profile/brand/contract/target routes |
| Content | GET/POST /content, GET/PATCH /content/:id, POST /content/:id/publications, PATCH publication, feedback and workflow actions |
| Files | POST /assets/upload, GET /assets, GET /assets/:id, POST /assets/:id/versions, GET /assets/:id/versions/:vid/download, preview route |
| Calendar & timeline | GET /calendar?from=&to=&clientId=&type=&status=, PATCH /calendar/:eventKey/schedule or domain patch, GET /clients/:id/timeline |
| Tasks/notes/reminders | CRUD /tasks, /notes, /reminders, POST /notes/:id/task, GET /notifications and read/dismiss |
| Campaigns/billing | CRUD /campaigns, /contracts, /targets, /obligations, /payments |
| Performance | GET/POST /metrics, import preview/commit routes; snapshot date and source |
| Reports/search/settings | GET /dashboard, GET /reports/data, POST /reports/pdf, GET /search?q=, GET/PATCH /settings |
| Sync/export | Google authorize/callback/connection status/disconnect, sync status/retry; import/export preview/commit and offline mutation replay |

API contract examples:
- PATCH /content/:id with expectedVersion and changes → updated record/version or 409 conflict with server record.
- Calendar list event: eventKey, sourceType, sourceId, clientId, title, kind, start/end, allDay, color, readOnly, status.
- Offline mutation: operationId, entityId, action, baseVersion, payload, queuedAt. Replay returns applied/conflict/rejected and current record. Reusing operationId must return same result (dedup).
- List query dates use half-open ranges [from,to); monthly reports use configured Asia/Kolkata local calendar converted to UTC boundaries.

## Offline and PWA implementation

Cache app shell and selected authenticated user's record data, not secrets or all large assets. IndexedDB outbox survives reload and offline edit; distinguish offline vs server unavailable. New pending records use client-generated unique IDs. Optimistic UI marks pending; replay in dependency order, with per-item retries and server version checks. For conflicts show local/server versions and explicit resolve choices; never silently discard. Validate real auth after reconnect; don't accept unauthenticated writes. Sign-out clears private cache only after preserving or resolving unsynced edits (warn). Service worker caches immutable build assets; avoid blindly caching auth/API responses or confidential media. Keep offline media upload/download excluded; document what can be previewed from cached content.

## Reminder and Google Calendar sync design

- Schedule local notifications from due_at/rules; worker checks due time, transactionally claims/sends visible notification and deduplicates by rule/source/occurrence.
- Reschedule/cancel pending notification on source date change. Overdue/target checks use configured thresholds. Restart catch-up is safe and not a flood.
- Calendar sync outbox writes create/update/delete intentions transactionally with source changes. Only sync configured event kinds and minimal titles/date/reminders. Stable Google event mapping; retry with backoff and visible errors; calendar connection revoked → pause queue, don't lose records. One-way: changes in Google never overwrite local data. Test create/update/delete/retry/dedup with mock; live authorization only with explicit permission.
- Use calendar-scoped authorization with minimal privileges and protected tokens. No social OAuth or publishing code. No guarantee of firing local notifications while PC process is off; already-synced Google events may notify externally.

## Storage and operations
Begin with a local directory under user-configurable data root, independent from public build assets/repo. Storage interface: put stream, stat, read range, remove explicitly, list usage; optional cloud adapter later, no required cloud service. File uploads use bounded sizes and safe streaming; reject unsupported/unsafe payload; don't trust MIME or filenames. Create derived poster/preview without rewriting original. Store free/used bytes by backend/client. Backups: consistent SQLite + media manifest, manual export/restore with version info, verification and documented procedures; backup destination explicitly chosen by user. Avoid keeping client data in logs, source or public paths.
