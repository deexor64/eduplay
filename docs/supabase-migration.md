# Supabase migration plan

**Decision** — EduPlay uses Supabase for authentication, PostgreSQL and file storage. R1 integrated the application. Historical data transfer and live cutover remain pending. Keep Next.js and initially retain Prisma for the application schema.

**Development path** — Use the [R0 development setup](development.md) for an isolated cloud project with synthetic data. See [verification](verification.md) for the R1 rehearsal. No accounts with the retiring providers are required for this setup.

**Existing data** — Use the stages below to prepare R4. If there are no historical records to transfer, skip import and reconciliation against previous providers. Verify the complete workflow on a clean Supabase installation. If old data exists, preserve it until the import and recovery checks pass.

## Scope and ownership

| Component | Previous installation | R4 transition |
| --- | --- | --- |
| Application data | Neon PostgreSQL via [Prisma](../prisma/schema.prisma) | Move to Supabase PostgreSQL. Keep Prisma as the owner of application schema migrations and preserve existing identifiers. |
| Authentication | Firebase browser and server clients, custom claims and `AuthProvider` | Replace Firebase with Supabase Auth. Link each verified identity to its application user. |
| Files | EdgeStore URLs in profiles, activity content and saved answers | Move uploaded files to Supabase Storage. Separate profile photos and activity assets. Resolve stable object keys at read time. |
| Server logic | Next.js API routes and server actions | Keep policy checks, validation and grading on the server throughout the migration. |
| Scheduled cleanup | A job that currently performs no deletion | Decide retention separately. Keep destructive cleanup disabled during migration. |

### Decisions before the first rehearsal

- Determine whether the target starts empty or requires a historical import. Record the source of truth for each service, the maintenance window, the person responsible for rollback and how long the old system will remain recoverable.
- Choose one schema migration owner per object. Limit Prisma to application-owned tables. Keep provider-managed authentication and storage internals out of the application migration history.
- Identify any tables reachable through a browser-facing data API. Restrict grants and use row-level security for exposed data. Test with real application roles in an isolated project. A privileged database connection can behave differently from a pupil session, so keep application authorization checks.
- Choose distinct runtime and migration connections appropriate to the installed Prisma version. Keep secrets on the server and out of client bundles, documentation and logs.

See the official [Prisma connection guide](https://supabase.com/docs/guides/database/prisma) and [row-level security guide](https://supabase.com/docs/guides/database/postgres/row-level-security) when selecting connection and access settings.

## R0 development baseline reconciliation

New projects start with [0_init](../prisma/migrations/0_init/migration.sql) and then apply subsequent migrations. Do not deploy that SQL over an existing schema. The original six migrations remain in Git at revision `d15b024`. For the confirmed development project the following one-time process is complete.

1. Verify all six original checksums and compare the live schema to the R0 Prisma model. Confirm the private schema, six matching fixture identities, RLS and absence of lessons or attempts.
2. Apply the transactional [R0 fixture bridge](../prisma/upgrade-r0-dev.sql) with Prisma db execute. It adds only the nullable unique Auth UUID and fills it for exact fixture matches. Any mismatch aborts the transaction.
3. Require an empty Prisma migrate diff against the R1 baseline model. Run `pnpm exec prisma migrate resolve --applied 0_init` and `pnpm exec prisma migrate status`. Preserve the six old history rows alongside the new baseline. Never reset a cloud project. If interrupted after step 2, verify the model and mappings before resuming at step 3.

This bridge is specific to R0 synthetic fixtures. A historical installation needs its own inventory and reviewed mapping.

## Assessment upgrade

Before [1_assessment](../prisma/migrations/1_assessment/migration.sql), pause writers, verify the backup and run the read-only [pair inventory](../prisma/inventory-progress.sql) with the search path set to the intended private schema. Record only the aggregate counts. Check historical imports before loading them into a constrained target.

If any duplicate pair exists, stop. Preserve every ID, timestamp, answer and grade. Obtain an explicit retention decision from the data owner and review a separate reconciliation plan before making any change. No default winner is selected. The migration repeats the check under lock and rolls back on duplicates. If a deployment attempt fails, review Prisma migration status and the actual schema before retrying.

With zero duplicate pairs the migration adds the unique index, activity revision trigger and nullable progress schema version. Existing progress keeps its original JSON and a null version. Verify V1–V7 with a compatible build before resuming writes. Keep the reader for version 1 if the writer is disabled.

## Stage A · PostgreSQL

1. Rehearse with a disposable project and synthetic fixtures. Inventory migration history, counts per model, duplicate progress pairs, orphaned links, enum values and JSON variants. Capture representative dashboard results.
2. For a clean target, apply the reviewed application migrations in order. For an existing target, first reconcile migration history and schema drift. Use one import strategy to prevent applying the same schema twice.
3. If historical data is in scope, take a restricted backup and prove it can be restored in an authorized environment. Preserve primary keys, foreign keys, timestamps, read receipts and JSON. Import users and templates first, profiles next, then activities and notifications, followed by progress and notification reads.
4. Compare all eight model counts and key sets. Verify relationships, grade distribution, score totals, publication states and representative review payloads. Investigate every discrepancy. Record only aggregate evidence.
5. Verify the application queries against Supabase PostgreSQL. Run V1–V10 from the [verification plan](verification.md) after the identity and storage stages.

**Acceptance** — The same pupil IDs resolve to the expected activities and saved work. The migration introduces no unexplained data differences or additional access.

## Stage B · Supabase Auth

Legacy registration stored the Firebase UID in `User.userID`. Replacing this value throughout the database would affect linked profiles and read receipts. Keep the application key stable.

1. Populate the unique `User.authId` mapping with each verified Supabase subject. Require exactly one match per identity. Preserve teacher and pupil IDs separately. Reconcile ambiguous and missing records before switching sign-in.
2. Keep staff role, account type, grade and status under server control. Separate application roles from database roles. Never infer administrator rights from editable profile metadata or match existing accounts solely by a supplied email.
3. Rehearse first-administrator access, password setup or reset, Google sign-in, email verification, suspension, logout and session renewal. Select a supported account transfer or invitation flow. Do not export plaintext passwords.
4. Switch the sign-in adapter only after account linkage is verified. Track identities created during transition so rollback can preserve new accounts. Remove obsolete claims handling after the recovery window.

The application now uses Supabase for sign-in, token verification and administration. Verify that a new user can complete the entire sign-in and recovery flow through Supabase Auth.

**Acceptance** — Each test identity reaches one correct profile and retains its permissions, saved work and notification history. An unlinked identity has no application access.

## Stage C · Supabase Storage

1. Inventory `User.displayPicUrl`, `Template.sampleActivity`, `Activity.activityData` and `Progress.data`. Distinguish bundled artwork from remotely stored files. Record shared references so one object can support several activities.
2. Define ownership, read, write, replacement and removal policies for each bucket. Keep profile images private. Limit lesson media visibility to the intended audience. Enforce file type and size on upload.
3. Copy objects and verify file counts, sizes and content checksums. Keep a restricted mapping from old references to new keys. Update the uploader, image configuration and readers before changing stored references.
4. Resolve private files at request time. Never persist an expiring signed URL as the permanent media reference. Verify older reviews and new uploads before retiring old objects.

See [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control). **Acceptance** requires every referenced asset to resolve for an authorized viewer and private photos to remain inaccessible to unrelated accounts.

## Cutover and recovery for an existing installation

| Point | Proceed when | Recovery action |
| --- | --- | --- |
| Before switching | Restore rehearsal passed, backup verified, no unexplained discrepancies, previous release available | Leave the source active and resolve differences in isolation. |
| During switch | Writes paused, final changes copied, reconciliation repeated and all three Supabase services verified together | Keep writes paused. Restore the previous configuration and compatible application release, then repeat smoke checks. |
| After switching | Sign-in, authoring, publication, submission, saved review and access checks pass | If writes resumed, pause again and reconcile new records, identities or files before switching back. Never discard accepted pupil work. |
| After observation | Error rates, account linkage and data checks remain acceptable for the agreed window | Retire old credentials and services only after recovery evidence is recorded. |

Stop the transition for unauthorized access, lost links, unreadable reviews, missing media or inconsistent marks. Record the stage, release, verification results, unresolved differences, rollback point and decision in the migration log. Keep raw personal records outside the repository.
