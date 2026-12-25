# Scope guard — what NOT to build

Companion to SRS sections 1–2. Use this document to prevent scope creep and retire the legacy product behaviour.

## Product boundary
SocialPulse is a **personal content CRM + digital asset library + editorial calendar + operations/CEO reporting workspace**. It records work the operator completes elsewhere and reminds the operator to perform future work.

| Capability | Required disposition |
|---|---|
| Automated social media posting, submit-to-platform, retrying failed publications | Remove from active codepaths, UI, scheduler, routes and runtime; historical source may remain in a separate archival branch. No remote posting side effects. |
| Social publishing OAuth, connected account/token vault, HMAC external approval links | Remove/hide from active product; preserve only informational profile URLs and manual approval status. Existing tokens are sensitive, never export or migrate into the new client profile. |
| Recurring auto-publish queue, first-comment/link decoupling, platform compiler/preflight, reply dispatcher, live platform adapters | Retire from the active product; no new work on publishing algorithms or network jobs. |
| Old media cleanup based on post age/status | Disable. Permanent archives and revisions may not be expired by publisher cleanup. Temporary-file GC only after explicit classification and reference checks. |
| SEO management (keyword tracking, ranking, backlink, audit, Search Console) | Fully excluded, even if old notes mention it. |
| Advertising automation and ad-network APIs | Excluded. Basic local campaign dates, platform, budget, status and notes only. |
| Social performance analytics automatic API calls | Deferred. Current release supports manual entry and CSV/Excel imports. Optional future read-only integrations require a new request. |
| Accounting, invoice generation, payments processed in app | Excluded. Record due amounts, payments and balances only. |
| CEO/employee/client sign-in and RBAC workflows for teams | Not in release. One operator; designer/editor names are text, CEO sees on-screen/PDF reports. Authentication for the operator remains. |
| Actual Power BI, Excel/PPT report exports | Not required. Interactive internal dashboard and PDF reports only; structured data bulk export is a separate required feature. |
| Recurring posting schedules, next-date suggestions | Not selected; explicit planned dates and reminders suffice. |
| Native apps, cloud SaaS, two-way calendar, remote mobile access | Not required. Installable responsive PWA with local hosting; calendar synchronization only outward. |
| Automatic backups, duplicate file detection | Not selected. Documented manual backup/restore is a proposed safety baseline; do not add a complex backup service. |

## Approved external interaction
Only optional cloud storage backend configured by the user, and one-way Google Calendar synchronization after explicit OAuth authorization and calendar selection. Do not expose private note bodies, billing details or media to Google Calendar by default; use concise event title/time and enable details only if approved. Date synchronization is not media publication. All tests use mocks or user-approved sandbox resources; no actions against real accounts without authorization.

Actual posting remains Meta Business Suite, YouTube Studio or other user-operated tools. A record's Published status and links are manually recorded, and do not trigger a network call.

## Completion gate for exclusion
Verify with code search and runtime tests that scheduler start, old route access, startup/shutdown, opening existing scheduled records, editing dates/status, approval and manual publication cannot invoke legacy platform adapters or media deletion. Legacy code on disk alone is not a failure if isolated and unreachable, but prefer removing obsolete active imports/routes and dependencies where safely possible. Document retained archival code. Do not disable authentication or unrelated safeguards.
