# Legacy audit and migration plan

## Evidence from supplied post_automation.zip (static inspection only)

The existing snapshot identifies itself as SocialPulse 2.0. These observations are starting points, not claims about the latest checkout or tested behaviour. Codex must re-inspect the actual repository and record differences.

| Source area | Observed implementation | Refactor disposition |
|---|---|---|
| src/server.js | Express setup, auth/security middleware, static public assets, uploads mount, route registration, startup calls startScheduler(60000) | **Do not run before safety changes.** Stop legacy startup, gate new worker separately, retain proven routing/auth/health. |
| src/scheduler.js | Imports dispatchPost and syncPostMetrics, processes due jobs, retry logic, cleanupOldMedia with 24-hour threshold, unlinkSync | Retire auto-publishing and platform metrics calls. Remove destructive cleanup from runtime. Implement a local reminder worker and separate Google sync worker. |
| src/db.js | node:sqlite DatabaseSync, SQLITE_PATH, WAL, foreign keys, clients/social_accounts/posts/queue_rules/post_metrics_snapshots/engagement_tasks/users/audit_logs/idempotency_keys/revoked_tokens/oauth_states, ad hoc ALTERs | Audit schema/data. Retain proven client/auth and SQLite primitives; add versioned migrations and new content/media models with explicit mapping. Avoid importing stale status assumptions. |
| src/db/postgres-schema.sql, src/db/postgres.js | PostgreSQL schema/support present; actual repository routing must be verified | Local SQLite only required. Do not extend Postgres unless needed for safe existing-data handling. |
| src/routes/posts.js | Posts CRUD, schedule, metrics, retry | Replace publishing-centric routes with content/activity/publication-history APIs. Remove retry/publish/metrics fetch paths from active routes. |
| src/routes/clients.js | Client CRUD, social account token registration, audit/export/erase | Retain client CRUD where safe; extend profile fields; informational social links only. Audit hard-delete paths for archived data and media integrity. |
| src/routes/review.js | Client approval tokens and public review endpoints | Manual operator approval records replace external approval links. Retire endpoints. |
| src/routes/inbox.js, queueRules.js, src/platforms/*, compiler.js | Social reply, scheduling and platform-specific capabilities | Retire active wiring; not required. Archived branch retains historical code if owner wants. |
| src/routes/system.js | Health/status/ready endpoints, compile and platform metadata | Keep useful local health, remove publishing-specific routes. |
| src/media/storage.js | Local signed URLs and S3/R2 upload/public URL helpers; designed for platform ingestion | Reuse proven adapter code if appropriate, but private authenticated asset access replaces public ingestion. Local permanent storage is default. |
| src/media/transcoder.js, worker.js, middleware/upload.js | Media pipeline/in-process upload handling | Reuse safe preview/transcode components; preserve original bits and ensure temp/derived vs archival classification. |
| src/auth.js, src/middleware/auth.js, src/routes/auth.js, src/crypto.js | Existing auth and roles/token encryption routines | Verify security and single-owner behaviour, remove legacy bypasses/default secrets if present. Avoid exposing token settings. Keep one operator with access to all client records. |
| public/index.html, public/styles.css, public/js/* | Browser-native frontend, composer, calendar with month/week and drag-drop | New React UI; reuse business logic that is independently validated, not old UI or publisher assumptions. |
| package.json, Dockerfile, docker-compose.yml, test/* | Node scripts, declared >=20 engine, use of node:sqlite, legacy/live tests, Docker SQLite/upload paths | Verify current supported runtime and lockfile. Update commands for safe local use, create isolated test paths. No need for public tunnels or Docker in mandatory local setup. |
| README and docs/roadmap.md | Auto-poster product goals | Superseded product goals; retain relevant historical documentation separately. |

## Phase 0 — Safe inspection before any execution

1. Inspect Git status, remote, existing branches, existing AGENTS instructions, supported Node runtime and scripts. Do not overwrite user edits. Do not install/run arbitrary legacy scripts before inspection.
2. Identify live data paths, uploads, temp dirs, cloud settings and all externally callable jobs. The supplied archive includes .env and SQLite DB/WAL/SHM files; do not reveal values.
3. Make a safe baseline branch or non-destructive local source copy. Use a consistent SQLite backup of the original while quiesced, or the SQLite backup API. Do not copy only the main DB file while writes may be outstanding in WAL. Preserve media separately with checksums where practical.
4. Use isolated synthetic DB and media dirs; guard tests by env and preflight paths so they cannot touch originals. Do not use legacy seeded credentials or real API credentials. Remove hard-coded fallback credentials from active path if found.
5. Remove scheduler startup, platform adapter imports/routing, old retry endpoints, callback/public app publishing paths and old cleanup access from active runtime. Validate by static searches and a test which fails if any networking publisher is called.
6. Do not start any legacy test marked live. Run only inspected, isolated unit tests; classify existing tests as useful, obsolete publisher tests or safety risks. Replace superseded tests with new acceptance tests.
7. Record baseline counts/issues in progress log without displaying confidential client content.

## Proposed migration mapping (verify field names and values against actual schema)

Use additive, versioned migrations or a new destination schema with mapping tables. Prefer one reversible migration process over changing the only DB in place. Preserve source record IDs in a `legacy_map` (source_table, source_id, target_id, migration_version) for idempotency. Never infer missing data.

- clients → clients (preserve ID or map it; name, colour, creation date).
- social_accounts → social_profiles (informational platform/name/handle/URL only). Do NOT migrate encrypted publishing credentials or refresh tokens; handle legacy secret retention separately.
- posts → content_items. Map master caption/hashtags, available dates, legacy status and platform metadata. Determine factual publication state from evidence/results, not from scheduled_at or a generic completed status alone. Ambiguous records marked imported/needs_review. Preserve raw non-secret legacy status/source as reference.
- prior successful platform results → publication_histories only when actual platform/URL/date are available; do not invent published timestamps/links. Missing URL/time remains null.
- media_path, thumbnails and overrides → assets/asset_versions/links ONLY when files exist; use original filenames and bytes, validate path stays inside configured root, copy/archive originals, preserve version labels. Missing files create a migration issue, never fabricate assets.
- metric snapshots → time-stamped metrics with provenance; preserve unknown/missing values and units; do not rerun live sync.
- review or workflow states → mapped status and approval history where evidence exists; preserve old labels in import metadata.
- user/auth → retain valid operator account as needed, reset credentials safely if old defaults or exposed secrets. No auto-migration of unnecessary employee/client permissions.
- old queue rules, auto-post jobs, tokens, inbound engagement, OAuth state and idempotency from posting → archive-only; do not start or re-enqueue them.
- existing Obsidian canvases may be imported later using only available posting dates, captions and links, plus actual available associated media. Do not include plaintext passwords or fabricate missing linked images.

## Migration validations and rollback
- Dry-run reports counts by entity, warnings, skipped records, unresolved media and unclear publication statuses. No destructive source modifications.
- Execute against copy, transactionally. Count source→destination mappings, check unique relations, FK check, SQLite integrity check, sample preserved data, checksum originals; run migration twice to verify no duplication.
- Test file persistence and referential integrity after restart, archive client preservation, and no publication or deletion when importing old pending posts.
- Provide operator-readable report and migration rollback using original DB/media baseline. Only switch actual production paths once explicitly approved; original copy stays intact.
- Keep new schema migrations in source, no secrets or migrated client data in Git. The existing uploaded archive itself is not included in this documentation pack.
