# SocialPulse
Local single-operator workspace. Use Node 24 and npm ci, then npm test.
Only src/server.js and the new web build are supported. Legacy source, Docker files, public/, test/ and older docs are historical. Never run old scripts, tests or deployment recipes against live data. No social integrations. See docs/socialpulse for scope and progress.

## Windows setup
Use Node 24, npm ci, npm run build, npm run setup, then npm start. Open http://127.0.0.1:3210. The hidden password prompt runs locally once. Default data lives under ~/.socialpulse. Set SOCIALPULSE_HOME in the process before setup and startup to use a different private folder outside the repo. Never point it at legacy files. Dates entered in the UI use India time.
Run npm test after building. Browser tests use installed Chrome. Do not run legacy test files. No existing data is automatically imported.
Install FFmpeg on PATH for media and tests. Files stay under originals in the private workspace folder. Limit 512 MiB per file. Rejected or interrupted writes may leave unreferenced files. No automatic removal.
