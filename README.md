# SocialPulse

SocialPulse is a local workspace for one digital marketing manager. Track client commitments, creative production, manual publication, team assignments and payments on one computer.

**Nothing posts to social networks.** Marking a creative complete records production. Recording a publication means you have already posted it elsewhere.

## Start on Windows

Install Node.js 24 with npm and put FFmpeg on your PATH. Use Chrome or Edge for the workspace. The browser tests need Google Chrome.

From the project folder in PowerShell, run these commands for a fresh installation.

```powershell
node --version
ffmpeg -version
npm ci
npm run build
npm start
```

Open [SocialPulse on this computer](http://127.0.0.1:3210). Keep the terminal open while working. The server listens on loopback and opens without a password. Anyone with access to this computer can use the running workspace.

After setup, you can double-click [SocialPulse.cmd](SocialPulse.cmd) instead of running `npm start`. The launcher opens the default browser and reuses a compatible server. Closing a browser tab leaves the background process running. A desktop shortcut can point to the launcher as long as the project stays in place.

## Daily workflow

| Goal | Where to start |
| --- | --- |
| Log finished work | Open **Add creative**. Select the client, enter a name and type, choose **Complete**, then confirm the work date. Use **Yesterday** for recent work or pick an earlier date. |
| Enter several creatives | Use **Save & add another** to keep the client and work day. Each entry gets its own title, files and publication links. |
| Plan upcoming work | Choose a draft workflow and set a planned deadline. Open **Calendar → Filters** to narrow by status, member or type. Dates and times use India time. |
| Record a post | In **Creatives**, open the actions for an existing creative and choose **Record publication**. Enter the platform, date and link for each post. |
| Assign work | Add people in **Team**, then assign client tasks or creative roles. Members are directory records without logins. Personal checklists stay separate. |
| Review progress | Check **Dashboard → More insights**, team workload and monthly client targets. Use **Payments** for collections and **Reports** for summaries and PDF printing. |

Required fields have an asterisk. Captions, media and publication rows are optional. If you add a publication row, fill in its required fields or remove the row. If saving fails, correct the highlighted field in the open form. Refreshing may lose an unsaved draft.

## Update or restart

If a new form shows a generic validation error for completed work, an older server may still be running. A browser refresh alone cannot update that process.

1. Save or copy open drafts, note the selected files and sync pending offline edits. Keep the browser profile intact.
2. Stop a foreground server with **Ctrl+C** in its terminal. For a background launcher, the simplest option is to save your other work and restart Windows. To avoid a reboot, use the inspection commands below.
3. Back up the workspace before updating. Keep the same private data folder. After updating the source, run `npm ci` if dependencies changed and `npm run build` for the current interface.
4. Run `npm start` or open `SocialPulse.cmd`. Reload the local page after the server starts.

To identify a background listener, run these read-only commands in PowerShell.

```powershell
$listener = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 3210 -State Listen
Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" |
    Select-Object ProcessId, Name, CommandLine
```

Only if the current listener is the expected SocialPulse Node process running `src/server.js`, use `Stop-Process -Id $listener.OwningProcess -Confirm`. If the port is unused, skip this step. Never reuse an old process ID or stop all Node processes.

## Data and offline use

The default workspace is `%USERPROFILE%\.socialpulse`. It contains `workspace.sqlite`, original files under `originals`, and related local data. Set `SOCIALPULSE_HOME` before startup to use a different private folder outside the repository. An empty folder opens a separate workspace. No legacy data is automatically imported.

- Keep media, databases, tokens, backups and environment files out of Git. Upload limits are 512 MiB for media and 20 MiB for PDF attachments. Interrupted writes may leave unreferenced files. There is no automatic media cleanup.
- Use one tab at the same loopback address. After a successful connected load and service worker activation, the same tab can show cached records and calendar events offline. Pending edits use encrypted IndexedDB storage. Reconnect before closing the tab or clearing browser data.
- Uploads, bulk operations, report generation, imports and live reminder checks need the local server. Media originals stay outside the browser cache.

## Local backups
Finish pending edits, stop the server and choose unused private directories outside this checkout. From the same environment run
```powershell
node scripts/snapshot.js backup D:\Private\PulseBackup
node scripts/snapshot.js restore D:\Private\PulseBackup D:\Private\PulseRestored
```
Keep an independent protected copy. These snapshots contain private workspace key material, private records and every registered original and preview. Restore requires a new folder, verifies integrity and compares hashes. Never use a failed restore. Only after inspection and approval set SOCIALPULSE_HOME to the restored path. Keep the previous workspace for rollback. Never replace posts.sqlite. The legacy baseline script is separate and requires all old processes stopped.

## Optional Google Calendar
Leave GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and CALENDAR_KEY unset for normal local use. To opt in, use an owned dedicated calendar, a Google OAuth client with redirect http://127.0.0.1:3210/calendar-return and a separate random 32-byte hex CALENDAR_KEY kept in a protected environment. Do not put these values in the repo. Use the exact 127.0.0.1 address. In Settings under Advanced, select event types and calendar ID, then consent. This can synchronize all eligible records, including historical items. Changes to selection may remove previously mapped remote events. Disconnect stops new dispatch and clears the stored token. Revoke separately in Google. Mock HTTP verified only. No live authorization tested.

## Development and tests

The supported app uses React, TypeScript, Vite, Express and Node SQLite. Start with `src/server.js` and the build generated from `web/`. Older Docker recipes, `public/`, `test/` and historical server code belong to the previous product. Keep them isolated from this workspace.

```powershell
npm run lint
npm run build
node --test --test-concurrency=3 checks/*.test.js
```

The tests use temporary data, local loopback servers and mock Google requests. Never run tests against client data or real external accounts. See the [requirements](docs/socialpulse/01-SRS.md), [migration guide](docs/socialpulse/03-LEGACY-AUDIT-AND-MIGRATION.md), [release checklist](docs/socialpulse/06-IMPLEMENTATION-CHECKLIST.md) and [decision log](docs/socialpulse/08-DECISIONS-AND-PROGRESS.md).

## License

[MIT](LICENSE)

Original license and authorship remain in LICENSE and package.json. Express, Helmet, Zod, React, React DOM, Vite, PapaParse, read-excel-file, pdf-lib, fflate, Prettier and the type packages are MIT. TypeScript, Playwright and idb-keyval are Apache-2.0. Refer to the lockfile for transitive packages. FFmpeg and Chrome are external installations and are not redistributed.
