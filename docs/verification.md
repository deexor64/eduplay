# Verification plan

Use this checklist with the [refactor plan](refactor-plan.md). The scenarios below are acceptance criteria for future changes. They are not an existing automated test suite.

## Current local checks

The reviewed checkout used Node.js 24.12.0 and npm 11.6.2. This is a known working combination for compilation. The repository does not pin a Node.js version. Run from the repository root with an isolated development configuration.

```sh
npm ci
npx prisma validate
npx tsc --noEmit --incremental false
npm run build
```

- `npm ci` runs Prisma client generation through `postinstall`. Run `npx prisma generate` again after schema changes.
- Prisma validation reads `DATABASE_URL`. It does not apply migrations. Check [the schema](../prisma/schema.prisma) before preparing a disposable database.
- The current build loads identity and guide clients while collecting page data. Inspect [the browser config](../src/lib/firebaseClient.ts), [the admin config](../src/lib/firebaseAdmin.ts) and [the guide route](../src/app/api/chatbot/guide/route.ts) for required settings. The guide still expects `OPENAI_API_KEY`. Never add real values to version control.
- For manual checks, `npm run dev` starts the development server. Sign-in, registration, persistence and file uploads require configured test services. The current project lacks a working initial administrator seed. An existing test administrator can synchronize templates from the Templates page.
- `npm run lint` currently prompts for setup. There is no test script and the configured `prisma/seed.ts` is missing. R0 addresses these gaps. Record blocked checks explicitly.

### Planned setup after R0

Use one isolated Supabase environment for PostgreSQL, Auth and Storage. Remove the old providers' settings from the test environment. Run the documented migrations and seed twice, then inspect the synthetic administrator, linked pupil accounts, templates and private buckets. R1 adds the sign-in, preview and upload checks through the app.

### Review baseline at `1fbdef0`

Prisma validation and generation, TypeScript and the production build passed in an isolated copy with disposable configuration. Without an AI key, page-data collection failed. Mocked service checks reproduced the two reporting defects in V8 and V9. The review did not exercise live accounts, database migrations or media services.

## Synthetic fixture set

Create one administrator, one teacher, one demonstrator, two Grade 2 pupils and one Grade 4 pupil. Include suspended and deleted cases and one identity with no linked profile. Keep all identities fictitious. Use a deterministic activity order and distinct timestamps.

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
| V11 | Rehearse the [Supabase transition](supabase-migration.md) and recovery for PostgreSQL, Auth and Storage. Repeat the classroom workflow with all legacy services disconnected. | Record counts, IDs, role access, saved results, read receipts and media references match. Reconciliation accounts for writes made after switching. |

## Suggested automation

Use unit tests for template parsers, score calculations and policy decisions. Use an isolated PostgreSQL database for queries, constraints, migrations and concurrent submissions. Use browser tests for the teacher-to-pupil workflow, visibility of controls, failed saves and review. Include manual keyboard, screen reader and touch checks.

For each change, record the revision, relevant check IDs, commands, expected and actual outcomes, and any unverified integration. Use synthetic data and redact tokens, names, email addresses and file URLs from evidence.
