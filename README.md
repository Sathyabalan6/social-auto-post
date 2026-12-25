# SocialPulse
Local single-operator workspace. Use Node 24 and npm ci, then npm test.
Only src/server.js and the new web build are supported. Legacy source, Docker files, public/, test/ and older docs are historical. Never run old scripts, tests or deployment recipes against live data. No social integrations. See docs/socialpulse for scope and progress.

## Windows setup
Use Node 24, npm ci, npm run build, npm run setup, then npm start. Open http://127.0.0.1:3210. The hidden password prompt runs locally once. Default data lives under ~/.socialpulse. Set SOCIALPULSE_HOME in the process before setup and startup to use a different private folder outside the repo. Never point it at legacy files. Dates entered in the UI use India time.
Run npm test after building. Browser tests use installed Chrome. Do not run legacy test files. No existing data is automatically imported.
Install FFmpeg on PATH for media and tests. Files stay under originals in the private workspace folder. Limit 512 MiB per file. Rejected or interrupted writes may leave unreferenced files. No automatic removal.

## Local backups
Finish pending edits, stop the server and choose unused private directories outside this checkout. From the same environment run
```powershell
node scripts/snapshot.js backup D:\Private\PulseBackup
node scripts/snapshot.js restore D:\Private\PulseBackup D:\Private\PulseRestored
```
Keep an independent protected copy. These snapshots contain owner credentials in hashed form, private records and every registered original and preview. Restore requires a new folder, verifies integrity and compares hashes. Never use a failed restore. Only after inspection and approval set SOCIALPULSE_HOME to the restored path. Keep the previous workspace for rollback. Never replace posts.sqlite. The legacy baseline script is separate and requires all old processes stopped.

## Operating limits
Use a single browser tab at the same loopback address. The app shell caches only static resources. Encrypted IndexedDB holds records and pending changes. Offline reload requires the same tab and an unexpired session. After expiry reconnect and sign in. Resolve conflicts before logout. Keep the browser profile until pending edits sync. Files, reports, calendars, imports and notifications require the local backend. Save a PDF through Analytics and the browser print dialog. Google Calendar has no live connection by default. Review docs/socialpulse/06 and 08 before operational use.

### Optional calendar
Leave GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and CALENDAR_KEY unset for normal local use. To opt in, use an owned dedicated calendar, a Google OAuth client with redirect http://127.0.0.1:3210/calendar-return and a separate random 32-byte hex CALENDAR_KEY kept in a protected environment. Do not put these values in the repo. Use the exact 127.0.0.1 address. In Reminder select event types and calendar ID, then consent. This can synchronize all eligible records, including historical items. Changes to selection may remove previously mapped remote events. Disconnect stops new dispatch and clears the stored token. Revoke separately in Google. Mock HTTP verified only. No live authorization tested.
