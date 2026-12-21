# Verification plan

Use this checklist with the [refactor plan](refactor-plan.md). V0–V11 have local evidence below.

## Current checks

Follow [development setup](development.md) for prerequisites and the guarded local seed. Run the commands below from the root. For a credential-free Prisma schema check on Linux, use a placeholder connection only for validation.

```sh
pnpm install --frozen-lockfile
DATABASE_URL=postgresql://localhost:1/fixture pnpm exec prisma validate
pnpm run lint
pnpm run typecheck
pnpm test
pnpm run build
```

[Classroom tests](../tests/classroom.test.ts) exercise the sample and saved-review services with synthetic responses for all three formats, a missing review and the empty dashboard. V8 and V9 run as required regressions, including pupil and staff queries, recency, weighted scores and zero possible points. [Setup tests](../tests/dev-target.test.ts) check direct and pooled development targets and reject invalid configurations.

### Container smoke checks

Use a clean checkout and shell without service variables. The following Linux example runs only the application. For a configured school see [deployment](deployment.md).

```sh
export EDUPLAY_PORT=13711
docker compose --env-file /dev/null config -q
docker compose --env-file /dev/null up -d --build
docker compose --env-file /dev/null exec -T app sh -ec '
  test "$(id -u)" != 0
  test -w .next/cache
  test ! -e .env
  test ! -e test_login.txt
  test "$(find src/templates -name meta.json | wc -l)" -eq 3
'
curl -fsS --retry 5 --retry-connrefused http://127.0.0.1:13711/ -o /dev/null
curl -fsS http://127.0.0.1:13711/templates/3-NameItems-tmpl/dog.jpg -o /dev/null
curl -fsS 'http://127.0.0.1:13711/_next/image?url=%2Fimages%2Favatar.png&w=64&q=75' -o /dev/null
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:13711/api/session
docker compose --env-file /dev/null down
```

Expect 401 for the anonymous session. Before stopping the app, check that the sign-in page displays the unavailable state. Inspect build history, runtime logs and image contents privately for accidental secrets. Keep raw output out of reports.

For authenticated checks, complete steps 1–4 of the [local integration setup](development.md#optional-local-integration-suite). On Linux use the following in place of the native server in step 5. Host networking lets this test container reach the CLI stack's loopback addresses. Run `pnpm run test:local` in the other local shell, then check **Sync Templates** and sample images through the browser. Stop the server when finished.

```sh
docker build -t eduplay:local \
  --build-arg NEXT_PUBLIC_SUPABASE_URL \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --build-arg NEXT_PUBLIC_SITE_URL .
docker run --rm --network host -e HOSTNAME=127.0.0.1 -e PORT=3711 \
  -e DATABASE_URL -e SUPABASE_SECRET_KEY eduplay:local
```

### R5 evidence

21 December 2026, cleanup working tree based on `df32cab` with the R4 changes. A clean copy of the tracked files used two more empty CLI 3.6.0 projects, synthetic fixtures and the native production server on loopback port 3711. No cloud connection or legacy provider settings were used.

- **V0** — Node 24.12.0 and pnpm 10.34.9 passed the frozen install, Prisma validation, Biome and Next lint, type checking and all 28 unit tests. Both the credential-free build and local build generated 26 static pages. The retired cleanup endpoint returned 404. Setup, seed and repeated setup verified six accounts, three templates and two private buckets. The optional seed added two browser accounts.
- **V1–V10** — Both login cases, the [HTTP suite](../tests/local-supabase.ts) and [Chromium assessment suite](../tests/local-assessment.ts) passed before and after recovery. Coverage included administrator sync and publication via actions, role and grade denials, registration retry and XLSX parsing, private uploads, concurrent scoring, rollback, legacy and current reviews, V8 pagination and the V9 empty and 67% dashboards on the first run. Chromium exercised all three editors, samples, preview, practice, scored play, saved review, keyboard input, emulated touch and retry after failed requests. The simulated database outage produced its expected diagnostic.
- **V11** — Repeated the [two-project restore](supabase-migration.md#v11-local-rehearsal) with a new baseline. Counts matched the [R4 inventory](#r4-evidence). All ten table digests matched this run’s source, including 17 saved results and two read receipts. Both buckets and all three files passed inventory and byte checks. Both databases had current migrations and no model drift. Mailpit password recovery, fresh sign-in, role and conflicting-profile checks, nine owner reviews and cross-pupil denials passed on both sides. Replay ended with 16 users, 57 activities, 34 results, three receipts and six objects. No unexplained differences. The temporary servers, projects, volumes and backups were removed.
- **Separate container check** — The app image build stopped during the frozen install when the npm registry request for TypeScript timed out. Container startup and Compose were not verified in R5. No Docker networking changes were made. Physical tablets, spoken screen-reader feedback, hosted delivery, OAuth, cloud restore, production roles and load remain unverified.

### R4 evidence

21 December 2026, based on `df32cab`. Two new local Supabase CLI 3.6.0 projects ran sequentially with PostgreSQL 17.12, Auth, Storage and Mailpit. The native app used 127.0.0.1 port 3711. Only synthetic data was used.

- **Setup** — V0 passed with Node 24.12.0, pnpm 10.34.9 and 28 unit tests. The source and destination each began without an app schema, accounts or buckets. Setup, seed and setup again verified six profiles, three templates and two private buckets before adding two demo accounts. Both targets applied both migrations, reported current status and showed no Prisma drift. All eight application tables had RLS, neither browser role had schema usage and all ten foreign keys were validated.
- **V11 comparison** — Followed the [rehearsal](supabase-migration.md#v11-local-rehearsal). Restored both logical dumps into the second project and recreated the private buckets via the Storage API. Full row digests matched for 12 users, 5 staff profiles, 8 pupil profiles, 3 templates, 29 activities, 17 results, 2 notifications and 2 read receipts, plus 12 Auth users and 12 email identities. This includes IDs, timestamps, roles, grades, legacy and versioned JSON, marks and references. One V2 negative fixture intentionally held both profile types and was denied before and after recovery. One profile image and two lesson images matched by key and bytes. No discrepancies.
- **Access and replay** — Temporary Chromium and API checks on each stack exercised Mailpit recovery, password setup, a new sign-in, three staff roles, independent receipt state, nine owner reviews and private images. Another pupil could not open those reviews or images. Anonymous and authenticated direct Storage downloads failed as expected. Both stacks passed the login, HTTP and assessment suites in [development setup](development.md). The replay added four users, 28 activities, 17 results, one receipt and three objects after comparison. No concurrent writers or live switch.
- **Limits** — The rehearsal used local owner privileges. It excludes cloud recovery, restricted runtime roles, OAuth, hosted mail, historical transfers, device and spoken screen-reader checks. No existing service was changed.

### R3 evidence

20 December 2026, working tree based on `ed520a2` after R2 at `054dd0f`. All records were synthetic. The native production build used the [disposable local setup](development.md#optional-local-integration-suite) on loopback port 3711.

- **V0** Node 24.12.0 and pnpm 10.34.9 passed the commands above in a clean copy without environment files. Both the unconfigured and local Supabase builds generated 27 static pages. The unit suite passed 28 tests with zero failures or TODOs. Setup, seed and setup again each verified six profiles, three templates and two private buckets before the two optional browser accounts were added. Local Prisma reported both migrations current and PostgreSQL showed RLS on all eight application tables.
- **V1–V4** Both `pnpm run test:login` cases and the [local service and HTTP suite](../tests/local-supabase.ts) via `pnpm run test:local` passed. They exercised staff roles, session recovery, suspension, logout, profile conflicts, grade eligibility, withdrawal, two pupils, private media, registration retry and an XLSX batch. Each bundled template recovered its original title, description, type and sample after a synthetic change and two administrator syncs. The template ID, linked activities and stored attempts remained intact.
- **V5–V7** Chromium saved and opened previews through all three editors. Fill Words rejected prose without a blank. Sample, preview and practice checks sent no progress requests. The HTTP suite exercised publication, submission validation, rollback and six concurrent retries returning one 75/100 result per format. Browser checks reopened each saved result through the Completed filter and checked both read-only review formats. Historical scores survived changes to the source lesson and template metadata.
- **V8** With two rows per page and another pupil’s result for A, the first pupil saw only C under Completed, total 1. Not Completed returned A and B, total 2. The unfiltered second page returned C, total 3. Both browser libraries returned to page one on filter changes and retained filters through a failed request and retry.
- **V9** On the fresh stack the second pupil started with zero completions, 0% and no recent work. After two submissions and a later edit of A, B remained first. The subject and overall values for 75/100 and 25/50 were both 67%. The dashboard count matched the pupil’s saved rows after a failed read and retry.
- **V10** Run `pnpm exec tsx tests/local-assessment.ts` as described in [browser assessment](development.md#browser-assessment-regression). The [usability checks](../tests/local-usability.ts) used Chromium at 600 × 800 with emulated taps and keyboard input. They checked accessible field and image names, instruction toggles, basket choices, Escape and focus return, written feedback, empty lists and failed reads. Filters fit at 390 pixels. [Player checks](../tests/local-assessment.ts) also exercised mouse dragging and preserved responses after a simulated save failure. A revision conflict and a failed save displayed no score.
- **Gaps** Accessible-name checks do not measure actual screen-reader speech. Verify spoken prompts and feedback with assistive technology and repeat on physical classroom tablets. Administrator publication and sync used server actions. The registration batch used the parser and HTTP endpoint. No school or cloud data, hosted email delivery, production role, container networking, load testing or V11 migration was exercised.

### R2 evidence

20 December 2026, local R2 working tree based on `0fe0256`. All records were synthetic. The [disposable integration setup](development.md#optional-local-integration-suite) used the native production build on loopback port 3711. The test app and Supabase stack were stopped afterward.

- **V0** Node 24.12.0 and pnpm 10.34.9 passed the commands above in a separate checkout without environment files. Lint, type checks and both unconfigured and local builds passed. Next.js generated 28 static pages. Unit tests reported 23 passes, zero failures and the two unchanged R3 TODOs. Guarded setup, seed and setup again verified six profiles, three templates and two private buckets before adding the optional browser accounts. Local Prisma reported both migrations current and all eight app tables retained RLS.
- **Migration** The [inventory](../prisma/inventory-progress.sql) returned zero duplicate pairs in the disposable app schema before and after testing. A separate synthetic table contained one duplicate pair. The migration raised its retention exception and rolled back. The same two records remained. No retention choice was made for existing data.
- **V1–V4** Both `pnpm run test:login` cases and `pnpm run test:local` passed. The [service and HTTP suite](../tests/local-supabase.ts) covered sync twice, staff roles, status, session failure, logout, missing and conflicting profiles, grade scope, withdrawal, two pupils, private media, registration retry after simulated failure, and a generated XLSX batch through the parser and registration endpoint including duplicate rejection.
- **V5** HTTP authoring, preview, publication and play passed for each template. [Contract tests](../tests/assessment.test.ts) cover repeated words and images, empty and invalid blanks, mixed case, whitespace, answer IDs, hidden names, external legacy references and rounding. Scored prompts omitted keys and answer-bearing filenames. Incomplete, forged and unauthorized submissions made no progress.
- **V6** For each template a forced exception after insertion rolled back the transaction. Six simultaneous HTTP submissions with three correct out of four returned one progress ID and 75/100. Reordering answers returned the same result. Different answers and stale revisions returned conflicts.
- **V7** The suite changed stored sample metadata temporarily and edited and withdrew the source lesson. Versioned reviews preserved the original title, revision, answers, feedback and score. The owner retained access to the saved private picture. Historical rows kept their original IDs, JSON and 17/50.
- **Browser** `pnpm exec tsx tests/local-assessment.ts` passed in Chromium for every template. Sample, preview and practice checks issued zero progress requests. A real revision conflict and an intercepted 500 showed no score. Retrying after the 500 preserved the responses. Both current and historical reviews were read-only and reopened the saved result.
- **Gaps** Authoring, publication and the Excel batch were exercised at the service or HTTP boundary. The editor and registration forms were not automated in this run. No cloud inventory or migration, hosted delivery, external image transfer, production database role, load test or touch and screen-reader assessment was performed.

### R1 sign-in follow-up after R1.5

The [browser sign-in regression](development.md#browser-sign-in-regression) reproduced two consecutive session requests on a pupil login against `b3a17e1`. On 20 December 2026 the updated production build passed `pnpm run test:login` with disposable local Supabase. Pupil and teacher sign-in each issued one password request and one session request before activities loaded. Each hard reload added one session request. A pending submission blocked a second submit. Failed password retry and switching accounts after logout in the same tab passed.

V0 and the V1–V4 service and HTTP suite passed with the combined live-session and profile query. Separate local Chromium checks covered the homepage link, valid Mailpit recovery, invalid recovery while signed in and signed out, and a pupil attempting to open the staff portal. The request counts measure browser behavior. Hosted latency and Google OAuth remain unmeasured.

The [login tests](../tests/local-login.ts) also verify the success message before the pupil and teacher redirects and its absence on failed attempts. In separate Chromium checks at 390 and 1280 pixels wide, the full message stayed visible for about 815 ms including navigation. Returning to sign-in with a restored session skipped the message.

#### Sign-in incident · 20 December 2026

**Recovered. Root cause unconfirmed.** Supabase Auth returned 200 for a password sign-in, then the local app returned 401 from `GET /api/session`. The browser stayed on the sign-in page across reloads. The same session opened the portal after a fresh local server started. The user subsequently reported that sign-in was working again.

Read-only checks of the development project found successful Auth user lookups and active, linked fixture profiles. The permission query succeeded during investigation. PostgreSQL logged three connection resets during the observation window. No evidence linked a reset to the failed request. The earlier permission helper returned the same 401 for access denials and service failures, so the original response cannot distinguish them.

**Reproduction and mitigation.** With disposable Auth reachable and PostgreSQL deliberately unavailable, Chromium reproduced the same 200 followed by 401. The [session endpoint](../src/app/api/session/route.ts) now returns 503 for a failed database check or temporary Auth outage. The [browser tests](../tests/local-login.ts) verify that a 401 still blocks access, while a service failure triggers one automatic retry and can recover without another password submission. The [local suite](../tests/local-supabase.ts) checks that the failure response omits database details.

**If it recurs**, record the UTC time, build revision, password and session HTTP statuses, and any sanitized `Session verification failed` stage and code. Compare those with Auth and PostgreSQL logs for the same interval. Exclude credentials, tokens, account details and raw network captures.

### R1.5 evidence

Verified locally on 20 December 2026 against the R1.5 changes based on `292b0c4`.

- **V0** Clean frozen install with Node 24.12.0 and pnpm 10.34.9, Prisma validation, Biome lint, Next ESLint, type checking, tests and build passed. Biome formatting passed for the four changed JS, TS and JSON configuration files. Tests reported 16 passes, zero failures and two R3 TODOs. Next generated 28 static pages. Native development and production both served the homepage and the unconfigured sign-in state.
- **Packaging** Docker on Linux x86-64 ran the app as uid 1000 with a writable image cache. Unconfigured Compose served the homepage, sign-in state, template JPEG and optimized avatar. The session endpoint returned 401. The configured image contained all three metadata files and native Prisma and Sharp libraries. Checks of the image, build output, history and app logs found no local test credentials.
- **V1–V4** Disposable local Supabase setup, seed and setup rerun verified six profiles, three templates and two private buckets. The [service and HTTP suite](../tests/local-supabase.ts) passed against the standalone server and again against Docker, including role changes, pupil scope, withdrawal, saved review, image access and registration retry. Separate Chromium automation against Docker synced twice, opened and checked three samples and three previews without progress writes, registered one account, exercised duplicate and valid Excel batches and completed Mailpit password setup and pupil sign-in.
- The browser automation was temporary. No cloud writes, school migration, hosted mail, Google OAuth, restricted production role, other CPU architectures or load tests were exercised.

### R1 evidence · 20 December 2026

- **V0** A clean copy without service settings passed the install, validation, lint, type check, tests and build above. Node 24.12.0 and npm 11.6.2 reported 16 passing tests, two R3 TODOs and zero failures. Next.js generated 28 static pages. Prettier passed on the changed TypeScript and configuration files. [Access tests](../tests/access.test.ts) cover policy boundaries, registration, review queries and image validation.
- **Fresh setup** A disposable local Supabase stack applied [0_init](../prisma/migrations/0_init/migration.sql). Seed and setup reruns each verified six profiles, three templates and two private buckets. Prisma reported no model drift. A separate schema replayed the six R0 migrations, applied the additive schema change and resolved the baseline. Deploy and status reported no pending migrations.
- **V1** [Local integration](../tests/local-supabase.ts) synced twice as the seeded administrator. Chromium opened the three samples and three previews and exercised Check. No progress POST or new row occurred. Missing-only template sync remains unchanged.
- **V2** Administrator, teacher and demonstrator access, authoring, publication controls, current role changes, suspension, deletion, logout with token reuse and missing or conflicting profiles were exercised. User-editable metadata did not grant staff access.
- **V3** Two Grade 2 pupils exercised Grades 1, 2 and 4. List, detail and submission restrictions, withdrawal before submit, practice denial, owner-only summary, review, profile and notifications passed. Chromium also saved a Name Items attempt and reopened the answers and private lesson image after withdrawal.
- **V4** Chromium registered an individual and imported duplicate and valid Excel batches. A Mailpit recovery link set the password and opened the pupil portal. Opening setup without a valid link while signed in was rejected. A simulated Prisma failure after Auth creation recovered on retry with one linked account. Private photo access, unauthorized uploads and invalid images were checked.

The browser checks were manual automation outside the repository. Use [the local integration setup](development.md#optional-local-integration-suite) to run the service and HTTP checks. These results exclude hosted email delivery, Google OAuth, migration of historical files and a production runtime database role. R2 still needs to verify scores and enforce single submissions.

### R0 evidence

- A clean copy without an environment file passed the checks above using Node 24.12.0 and npm 11.6.2. The test summary reported 10 passes, 2 TODOs and zero other failures. Next.js 16.5.3 and React 19.3.1 produced 25 static pages.
- The clean production server returned 200 for the homepage and displayed the sign-in unavailable state on sign-in, teacher templates and pupil activities. Anonymous activity requests returned 401, unconfigured uploads returned 503 and the removed guide route returned 404.
- The original checkout's missing seed entry, interactive lint prompt and dependency on an AI key during build have been resolved. See R1 above for subsequent coverage.

### Cloud verification

**21 December 2026 · Cloud development switch** — The existing application configuration already selected the same Supabase Cloud project as the scoped MCP configuration. Verification used Prisma and the Supabase clients directly. The temporary native build ran on port 3711.

- The private schema matched the pre-assessment model. Both affected tables were empty, the duplicate inventory was zero and no concurrent activity or progress writer was observed. No cloud data export was taken. Prisma deployed only [1_assessment](../prisma/migrations/1_assessment/migration.sql). Migration status was current, model drift was empty and the revision trigger was enabled.
- Eight synthetic accounts had matching Auth IDs, emails and profiles. The three stored samples and metadata matched the bundled templates. All eight application tables had RLS, all ten foreign keys were validated and neither browser role had schema usage.
- Temporary fixture sessions verified administrator, teacher, demonstrator and pupil access, expected denials, sample reads, the empty pupil dashboard, notifications and logout. Initial requests included a transient session 503 and unexpected 401s during parallel reads. The server logged Auth unavailability. Sequential checks and the repeated concurrent pupil requests passed. The cause remains unconfirmed.
- Both private buckets passed server upload, byte comparison and anonymous denial with temporary generated images. One follow-up list request failed. Database inventory and repeated API listing confirmed both buckets were empty after cleanup. No activities or results were imported. Removed 14 unused Docker volumes for seven old EduPlay test projects after verification.
- This verifies the development backend. It excludes hosted Next.js deployment, school runtime permissions, password delivery, load and cloud restore. The full V0–V11 rehearsal above was isolated from this project.

#### Earlier cloud audit

The R0 development project originally had six applied migrations. All six checksums matched revision `d15b024` and Prisma found no pre-upgrade drift. [Reconciliation](supabase-migration.md#r0-development-baseline-reconciliation) preserved these six history records and added the resolved baseline. Prisma reported no model drift and current migration status. This audit preceded the R2 migration.

A read-only audit confirmed six matching fixture Auth IDs, three templates, two private buckets and RLS on all eight application tables. Neither browser role has schema usage. There were no custom profile photos, remote sample URLs, activities, saved attempts or browser Storage policies. Cloud Auth accepted the publishable key and required email confirmation. The Google provider was disabled. This inventory covers only the dedicated development project. No classroom data was imported.

Supabase advisors reported the following follow-up items on 20 December 2026.

- The eight tables have no browser policies. This is intentional for server-only access. Verify a separate least-privilege runtime role before deployment. The owner connection used for migrations and seeding can bypass row security.
- Review execution privileges on the existing `public.rls_auto_enable` function for anonymous and authenticated roles, and review leaked-password protection in Auth before allowing real users. R0 left these project settings unchanged.
- Seven foreign keys lack covering indexes. Review query plans and index needs alongside the R2 progress constraint and R3 reporting work.

## Synthetic fixture set

The seed provides one administrator, one teacher, one demonstrator, two Grade 2 pupils and one Grade 4 pupil. For subsequent phases, add suspended and deleted cases and one identity with no linked profile. Keep all identities fictitious. Use a deterministic activity order and distinct timestamps.

Prepare a practice and a scored example of each template, one unpublished activity, one deleted activity and one Grade 4 activity. Include duplicate words, a picture, a pupil-only notification, a group notification and one legacy review per template. Keep the V8 pagination dataset separate so its counts remain deterministic.

## Acceptance matrix

| ID | Exercise | Expected result |
| --- | --- | --- |
| V0 | Install from the lockfile in a clean checkout, validate schema, check types, lint, run tests and build with the AI guide disabled. | After R0, checks run noninteractively without legacy provider credentials or AI keys. Repeating the Supabase seed creates no duplicates. |
| V1 | Sign in as the seeded Supabase administrator. Sync samples twice. Open all three in sample and preview modes. | Each code appears once. Samples render and checking answers creates no progress. Updated sample metadata follows the documented sync policy. |
| V2 | Exercise sign-in, roles, suspension and logout. Repeat protected operations without a linked profile, required role or status. | Only an active authorized account can change protected records. A teacher can author, an administrator controls publication, and a demonstrator follows the recorded role decision. |
| V3 | Compare the Grade 2 pupil's list, detail and submit permissions for Grades 1, 2 and 4. Withdraw an open activity before submission. Check another pupil's review, profile and notification. | The eligible published set is consistent. Withdrawal blocks new submissions. Private records remain limited to their owner. A denied operation makes no changes. |
| V4 | Register individuals and an Excel batch. Include duplicates and simulate a database error after identity creation. Retry. Check photo access as owner and unrelated pupil. | No password in the response or log. Retries leave one linked account per intended user. Private photos remain private. Invalid uploads fail before storage. |
| V5 | Author, preview, publish and play each format. Include repeated items, no blanks, missing responses and mixed-case words. | Invalid authored content and incomplete answers produce clear feedback. Practice, preview and sample create no progress. A scored prompt omits the answer mapping. |
| V6 | Submit three correct answers out of four. Repeat concurrently. Simulate a failed write and a stale revision. | The server stores 75/100 once. Duplicate requests preserve the first result. Stale or failed submissions never report a successful save. |
| V7 | Reopen one legacy and one current review per template after changing sample metadata. | Original answers, grade and media remain intact. Checking or resetting the review does not overwrite the saved result. |
| V8 | List A, B, C in that order, two per page. Only C is completed. Apply each completion filter. | Completed page one contains C with total 1. Incomplete page one contains A and B with total 2. The old code returned an empty completed page one with total 3. |
| V9 | Complete A then B. Edit A later. Include 75/100 and 25/50 in one subject, then check an empty account. | B appears first. With points-weighted scoring, the combined result is 100/150 rounded to 67%. Empty totals are defined. Practice leaves scored counts unchanged. |
| V10 | Navigate by keyboard and touch on a small tablet. Check spoken labels, answer feedback, a network failure, a filter with no results and a retry. | All exercises are operable, answers are not spoken prematurely, feedback includes text and retries preserve unsaved work. |
| V11 | Rehearse a [fresh installation](supabase-migration.md) and recovery for PostgreSQL, Auth and Storage. Repeat the classroom workflow with all legacy services disconnected. | Record counts, IDs, role access, saved results, read receipts and media references match. Compare before replay and account for later test writes. |

## Suggested automation

Use unit tests for template parsers, score calculations and policy decisions. Use an isolated PostgreSQL database for queries, constraints, migrations and concurrent submissions. Use browser tests for the teacher-to-pupil workflow, visibility of controls, failed saves and review. Include manual keyboard, screen reader and touch checks.

For each change, record the revision, relevant check IDs, commands, expected and actual outcomes, and any unverified integration. Use synthetic data and redact tokens, names, email addresses and file URLs from evidence.
