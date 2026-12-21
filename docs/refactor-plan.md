# EduPlay refactor plan

**Status** — R0 through R3.4 verified locally on 20 December 2026. See [verification evidence](verification.md) and [development setup](development.md). R4 and R5 verified locally on 21 December 2026. The separate R5 app image check remains open.

**Goal** — Preserve the three classroom activities and their saved history while making pupil access, assessment and a Supabase transition independently testable. Keep the current Next.js application and incrementally replace the parts that need work.

Read the [architecture](architecture.md) first. Use the check IDs in the [verification plan](verification.md) to record evidence as work lands. Each numbered item below can be a separate change. Check it off only after its acceptance checks pass.

## Sequence and dependencies

| Phase | Depends on | Outcome |
| --- | --- | --- |
| R0 | Existing checkout | Reproducible Supabase development setup and patched framework |
| R1 | R0 test harness | Supabase Auth and Storage integrated with pupil access controls |
| R1.5 | R1 application | Portable single-app deployment, pnpm and Biome |
| R2 | R1 identity and access rules | Server-verified scores and compatible review |
| R3 | R1 for filtering, R2 for final dashboard totals | Reliable progress reports and clear classroom controls |
| R4 | R0–R3 | Verified fresh Supabase installation and recovery with synthetic data |
| R5 | R4 acceptance | Retired dependencies and a repeatable release process |

R4 and R5 use only synthetic accounts, records and files in isolated environments. This fresh installation has no historical data to import. A live cutover and retirement of external services are outside both phases.

## R0 · Set up development on Supabase

- [x] **R0.1** Add a noninteractive lint configuration, a type-check script, a test runner and synthetic fixtures. Capture the two observed reporting errors as regression cases. Record current passing behavior for template samples and saved reviews.
- [x] **R0.2** Upgrade the pinned Next.js 15.3.3 and related React packages to compatible, supported patched versions. Review the [Next.js security advisory](https://nextjs.org/blog/CVE-2025-66478), update the lockfile and verify route generation. Handle unrelated package updates separately.
- [x] **R0.3** Remove the unused AI route or make it explicitly opt-in with lazy initialization and access limits. Remove build-time dependencies on the retiring services. Keep isolated tests independent of real accounts.
- [x] **R0.4** Document an isolated Supabase Cloud setup for PostgreSQL, Auth and Storage. Provide an `.env.example` with placeholders. Apply the Prisma migrations to an empty test database, prepare separate private buckets for profile photos and lesson media, and seed synthetic identities, linked profiles and the three templates. Repair the missing seed entry and verify that rerunning it creates no duplicates.

**Exit verified** — V0 passes without Firebase, Neon, EdgeStore or AI credentials. The synthetic administrator, pupils, templates and test buckets exist in Supabase. R1 connects these fixtures to the application screens.

## R1 · Protect accounts and pupil work

- [x] **R1.1** Replace Firebase sign-in, session handling and account administration with Supabase Auth. Resolve a verified session to an application user, current status and linked profile in one server helper. Require staff roles on staff operations. Deny missing or inconsistent profiles before querying records. Derive self-service profile access from the session.
- [x] **R1.2** Share pupil eligibility rules across activity list, detail and submission. Keep staff preview explicit. Scope progress detail and summary to the authenticated pupil. Enforce publication changes on the server and show the corresponding controls only to administrators.
- [x] **R1.3** Remove passwords from registration responses, logs and clipboard output. Use one-time setup for new accounts. Render imported text safely, preflight duplicate rows and make partial account creation recoverable on retry.
- [x] **R1.4** Replace the EdgeStore upload hook and route with Supabase Storage. Separate private profile images from lesson assets. Restrict upload access, content types and size on the server. Use built-in avatars while private access is unavailable. Audit existing photo references.

**Exit verified locally** — [V1–V4 evidence](verification.md) covers two pupils, all staff roles and recovery from an incomplete registration. Hosted delivery, OAuth and a production runtime role still require deployment checks. The [R0 baseline reconciliation](supabase-migration.md#r0-development-baseline-reconciliation) preserved existing IDs and migration history.

## R1.5 · Package the application for schools

- [x] Pin pnpm on Node.js 24, replace the npm lockfile and move formatting and general lint checks to Biome. Retain Next.js-specific lint checks.
- [x] Keep all roles, handlers and actions in one Next.js app with external Supabase Cloud and Prisma. Support native development, a non-root Docker image and single-service Compose.
- [x] Document [school deployment](deployment.md), configuration, migrations, upgrades and verification. Treat roughly 1,000 concurrent users per school as a planning assumption pending load tests.

**Exit verified locally** — [R1.5 evidence](verification.md#r15-evidence) covers V0–V4 and the container smoke checks. School rollout remains subject to the application and migration checks below.

## R2 · Move assessment to the server

- [x] **R2.1** Implement the [activity contracts](activity-contracts.md) for Fill Words first. It needs no media uploads. Add a legacy reader, a pupil-safe prompt, an answer parser, a scorer and a saved-review fixture.
- [x] **R2.2** Apply the pattern to Name Items and Sort Items. Give each item a stable ID. Validate author input and submitted answers for the specific format. Keep samples, previews and practice free of progress writes.
- [x] **R2.3** Switch scored submissions to answers only. Recheck eligibility and content revision when saving. Preserve original results for historical records. Inventory duplicate pupil/activity pairs, resolve them under an explicit retention decision and then enforce the single-result rule in the database.
- [x] **R2.4** Make duplicate submissions return the original result or a clear conflict. Distinguish a failed save from a successful result in the player. Keep legacy review available through the transition.

**Exit verified locally** — [V5–V7 evidence](verification.md#r2-evidence) covers all three templates, concurrent retries, rollback and historical review. The disposable target had zero duplicate pairs. A separate synthetic duplicate blocked migration with both records intact. Existing installations still require their own [inventory and retention decision](supabase-migration.md#assessment-upgrade).

## R3 · Repair reporting and classroom usability

- [x] **R3.1** In [activitiesService](../src/services/activities/activitiesService.ts), use the same pupil-specific completion condition for count and selection before pagination. Apply deterministic ordering and reset the page when filters change.
- [x] **R3.2** In [progressService](../src/services/progress/progressService.ts), order recent work by submission time. Normalize subject scores against possible points, handle empty totals and label the dashboard count as scored completions.
- [x] **R3.3** Require at least one actual blank in Fill Words. Use neutral accessible labels, independent answer ordering and feedback beyond color. Check touch, keyboard and small-screen controls. Provide clear loading, empty and retry states.
- [x] **R3.4** Make template sync repeatable for changed metadata. Preserve teacher activities and history. Consolidate duplicated filters and pagination only after pupil and staff behavior is covered.

**Exit verified locally** — [R3 evidence](verification.md#r3-evidence) covers V8–V10, including browser authoring, preview, pupil play and review for every format. Administrator publication was checked through the server action. V10 used Chromium keyboard input, accessible names and emulated touch. Physical devices and spoken screen-reader output still need manual checks.

## R4 · Verify a fresh Supabase installation and recovery

- [x] **R4.1** Rehearse the [fresh installation](supabase-migration.md) in an isolated Supabase environment. Use bundled templates and synthetic accounts, activities, results, notifications and media. Record the expected state for recovery checks.
- [x] **R4.2** Apply the Prisma migrations to an empty application database. Verify the schema, permissions, relationships and saved work using the synthetic fixtures.
- [x] **R4.3** Verify Supabase Auth account linkage, sign-in recovery and private Storage access. Rehearse restoring the synthetic installation and repeat the classroom workflow.

**Exit verified locally** — [R4 evidence](verification.md#r4-evidence) records the V11 restore and classroom replay on a second empty project. All row digests, role checks, receipts, media keys and object bytes matched.

## R5 · Finish cleanup and verify reproducibility

- [x] **R5.1** Remove any remaining obsolete provider adapters, dependencies, configuration entries and jobs from the repository. Retain recovery evidence and compatibility with saved activity formats.
- [x] **R5.2** Update the README, architecture, agent guidance and local setup. Follow the documented setup in a fresh isolated environment and run V0–V11 with synthetic data only.

**Exit verified locally** — [R5 evidence](verification.md#r5-evidence) covers V0–V11 on a fresh native build and two disposable Supabase projects. The separate Docker build timed out during dependency download.

## Decisions to record before implementation reaches them

| Decision | Proposed default | Needed by |
| --- | --- | --- |
| Demonstrator permissions | Selected 20 December 2026 for V1–V2. Allow template browsing and samples only to keep pupil records and authoring restricted. | R1.1 |
| Access to withdrawn activities | Selected 20 December 2026 for V3. Disable attempts and keep owner-only review so withdrawal preserves saved work. | R1.2 |
| Saved attempt policy | Selected 20 December 2026 for V5–V7. Keep the first scored result per pupil and activity to make retries safe. Allow unlimited unsaved practice. Stop on historical duplicates pending an explicit owner decision. | R2.3 |
| Installation and test data | Selected 20 December 2026 for R4 and R5. No existing school data needs transfer. Use synthetic fixtures for V0–V11, including recovery. Skip historical import, comparison with previous providers and live cutover. | R4.1 |

Record the selected option, rationale, impacted tests and date here when a decision is made. Class enrolment, assignments, new templates, parent accounts and teacher reporting are separate product work.
