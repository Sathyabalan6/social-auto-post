# AGENTS.md — SocialPulse Digital Marketing Workspace

## Mission
Refactor the existing SocialPulse application into Sathyabalan's personal/local-first digital marketing management workspace. The goal is a usable end-to-end product, not a mock dashboard or an auto-poster. Read the current requirements before changing code.

## Required documents (read in order)
1. `docs/socialpulse/01-SRS.md` — user-confirmed product scope and requirements.
2. `docs/socialpulse/02-SCOPE-GUARD.md` — release boundaries and mandatory exclusions.
3. `docs/socialpulse/03-LEGACY-AUDIT-AND-MIGRATION.md` — actual source evidence, audit and safe migration procedure.
4. `docs/socialpulse/04-ARCHITECTURE.md` — proposed technical design, schema, API and invariants.
5. `docs/socialpulse/05-UX-AND-REPORTING.md` — screens, behaviours and metric definitions.
6. `docs/socialpulse/06-IMPLEMENTATION-CHECKLIST.md` — only mark tested items complete.
7. `docs/socialpulse/07-TEST-AND-RELEASE.md` — acceptance tests and release criteria.
8. `docs/socialpulse/08-DECISIONS-AND-PROGRESS.md` — maintain decisions, assumptions and evidence.

If existing repo instructions conflict, preserve their unrelated conventions, and ask the operator about genuine conflicts. The new SRS and scope guard override older SocialPulse product roadmaps. Never overwrite a pre-existing AGENTS.md without merging applicable instructions.

## Non-negotiable constraints
- One local operator (password-free per operator request, loopback only) manages multiple **client records**; no team or client accounts.
- No social publishing automation, public platform OAuth for publishing, scheduled dispatch, retry jobs, social posting API connections, or live publishing tests. External manual publication is recorded locally only.
- No SEO module, advertising API integration, full accounting, invoices, actual Power BI integration, public SaaS, or two-way calendar sync.
- Google Calendar read/write authorization for **one-way calendar events** is allowed; it is not social publishing. Optional future social analytics APIs are out of this release.
- Permanent media must never be deleted by legacy cleanup, after publishing, or by a generic uninstall/reset. Destructive actions need explicit operator approval. No real client uploads or external event writes in tests unless specifically authorized.
- Never run the legacy server before inspecting and isolating the scheduler, external adapters, database and media cleanup. The supplied snapshot starts a publishing-related scheduler, and bundled DB files may contain real records.
- Never read or expose secret values unnecessarily. Do not commit `.env`, live database/WAL/SHM, raw media, tokens, or confidential screenshots. Rotate exposed credentials outside the test environment.
- No automatic migrations against original live files. Preserve originals, use a consistent copy/backup, run migration and tests only on isolated datasets first.
- Local-first, loopback default, one-way Google sync, stable record IDs, no duplicated manual entries.

## Engineering rules
- Refactor in vertical, testable slices. First inspect the repository and existing commands/version requirements; choose reuse based on evidence.
- Do not unnecessarily replace the backend, reintroduce old enterprise infrastructure, or select paid-only libraries. Maintain original MIT licence/attribution and document dependency licences.
- Use React/Vite/TypeScript as proposed; Node/Express and SQLite WAL as baseline. Confirm runtime is compatible with `node:sqlite`; the old package engine declaration alone is not proof.
- Make data changes transactional, validated, and migration-versioned. Use stable IDs, referential integrity, explicit time handling, and optimistic versions for offline writes.
- Distinguish planned vs actual publication, unique creative vs platform publication, budget vs spend, missing vs zero, and cumulative vs interval metrics.
- Design responsive Apple-inspired surfaces that are original, keyboard accessible, functional in dark/light mode, and not a proprietary UI clone. Do not use inert buttons or fake success states.
- Keep actual data local by default. No telemetry, cloud migration, exposed network listener, public upload path or third-party transfer without user approval.
- Add useful unit/integration/browser tests with synthetic fixtures. Never test against client accounts or production data. Mock Google Calendar until specifically authorized.
- Use the checklist as progress tracking. For each completed checkbox record evidence (test commands/results, migration count, or UI verification). Do not mark incomplete, skipped, mocked live functionality as fully verified.
- Update documentation and the decisions/progress log each phase. If blocked, stop that item's dependent work, report the blocker and continue independent safe work.
- Do not claim end-to-end success until all mandatory gates pass. Report residual risks and unverified live integration explicitly.

## Working procedure
1. Inspect repo, existing AGENTS files, Git state, scripts and source. Record audit findings and plan before performing destructive actions.
2. Complete Phase 0 safely before startup; use temporary DB and media paths.
3. Work sequentially through the checklist; prefer small reversible commits/patches, and stop for permission if a live data migration or external action is needed.
4. When ambiguous, choose a conservative explicit assumption in the decisions log; ask only if it materially changes scope or data safety.
5. Keep UI, API, tests and example data consistent. At phase finish run relevant tests and report failures.
6. Deliver runnable local setup, migration instructions, verified checklist, tests summary and known limitations.

Start with the exact task goal in `CODEX-START.md` and progress through the documents. Do not implement features simply because the old README mentions them.
