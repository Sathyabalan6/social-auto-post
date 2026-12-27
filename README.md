# SocialPulse
Local single-operator workspace. Use Node 24 and npm ci, then npm test.
Only src/server.js and the new web build are supported. Legacy source, Docker files, public/, test/ and older docs are historical. Never run old scripts, tests or deployment recipes against live data. No social integrations. See docs/socialpulse for scope and progress.

## Windows setup
Use Node 24, npm ci, npm run build, then npm start. Open http://127.0.0.1:3210. The workspace opens without a password. Anyone with local access to this computer can open it while the server runs. Default data lives under ~/.socialpulse. Set SOCIALPULSE_HOME in the process before startup to use a different private folder outside the repo. Never point it at legacy files. Dates entered in the UI use India time.
Run npm test after building. Browser tests use installed Chrome. Do not run legacy test files. No existing data is automatically imported.
Install FFmpeg on PATH for media and tests. Files stay under originals in the private workspace folder. Limit 512 MiB for media and 20 MiB for PDF attachments. Rejected or interrupted writes may leave unreferenced files. No automatic removal.

## Local backups
Finish pending edits, stop the server and choose unused private directories outside this checkout. From the same environment run
```powershell
node scripts/snapshot.js backup D:\Private\PulseBackup
node scripts/snapshot.js restore D:\Private\PulseBackup D:\Private\PulseRestored
```
Keep an independent protected copy. These snapshots contain private workspace key material, private records and every registered original and preview. Restore requires a new folder, verifies integrity and compares hashes. Never use a failed restore. Only after inspection and approval set SOCIALPULSE_HOME to the restored path. Keep the previous workspace for rollback. Never replace posts.sqlite. The legacy baseline script is separate and requires all old processes stopped.

## Operating limits
Use a single browser tab at the same loopback address. The app shell caches only static resources. Encrypted IndexedDB holds records and pending changes. Offline reload requires the same tab. Reconnect to resolve pending edits. Keep the browser profile until pending edits sync. Files, reports, calendars, imports and notifications require the local backend. Save a PDF through Analytics and the browser print dialog. Google Calendar has no live connection by default. Review docs/socialpulse/06 and 08 before operational use.

### Optional calendar
Leave GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and CALENDAR_KEY unset for normal local use. To opt in, use an owned dedicated calendar, a Google OAuth client with redirect http://127.0.0.1:3210/calendar-return and a separate random 32-byte hex CALENDAR_KEY kept in a protected environment. Do not put these values in the repo. Use the exact 127.0.0.1 address. In Reminder select event types and calendar ID, then consent. This can synchronize all eligible records, including historical items. Changes to selection may remove previously mapped remote events. Disconnect stops new dispatch and clears the stored token. Revoke separately in Google. Mock HTTP verified only. No live authorization tested.

## Local release checks
Run npm run lint (Prettier check), npm run build (strict TypeScript and Vite) and npm test (synthetic integration suite and installed Chrome). The app uses loopback as a browser secure context. Open the local site in Chrome or Edge and use the browser install option where available. Offline records work after first load and service-worker activation. Browser installation itself still needs verification. Production data remains outside this test plan.

Original license and authorship remain in LICENSE and package.json. Express, Helmet, Zod, React, React DOM, Vite, PapaParse, read-excel-file, pdf-lib, fflate, Prettier and the type packages are MIT. TypeScript, Playwright and idb-keyval are Apache-2.0. Refer to the lockfile for transitive packages. FFmpeg and Chrome are external installations and are not redistributed.

A schedule or Published status never sends a social post. To review outstanding release work see [the checklist](docs/socialpulse/06-IMPLEMENTATION-CHECKLIST.md) and [evidence](docs/socialpulse/08-DECISIONS-AND-PROGRESS.md). The historical repository and local baseline are for recovery only. Keep the original .env, databases, uploads and backup-local private. Avoid staging unrelated folders.

## Everyday Windows use
After setup, double-click SocialPulse.cmd or create a desktop shortcut to it. Keep the project folder in place. The launcher checks the local server, starts it in the background if needed, and opens the default browser. Closing the tab leaves reminders running until you sign out or restart Windows. No automatic sign-in task is installed. Run npm run build after frontend changes and restart the server after backend changes.
