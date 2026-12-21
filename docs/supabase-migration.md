# Supabase installation and recovery

EduPlay uses Supabase Auth, PostgreSQL and private Storage. Prisma owns the eight application tables. Supabase owns the Auth and Storage schemas. The R4 and R5 [decision](refactor-plan.md) covers a fresh installation with synthetic fixtures only. There is no historical import, live cutover or external service retirement. See [school deployment](deployment.md) for separate operational requirements.

## V11 local rehearsal

Use **two disposable local CLI projects** with distinct new project IDs, identical versions and the same loopback ports, one at a time. Keep the source stopped and recoverable until verification finishes. Never use this procedure with a linked, cloud or shared project. The application guard protects the TypeScript checks. It cannot validate Docker commands.

1. Follow [local integration setup](development.md#optional-local-integration-suite) in a clean copy. Run the login, HTTP and browser assessment suites. The HTTP suite leaves one intentionally conflicting profile for denial testing. To reproduce the recorded inventory also add a student group notification with a read receipt for the first Grade 2 fixture and a deleted copy of an unpublished activity with a new ID.
2. Use **Reset Password** for that pupil. Open the new message in local Mailpit, follow the setup link, set a temporary password and sign in again. Check the pupil’s saved reviews, withdrawn lesson picture, private photo and read status. Check that a different pupil cannot open the first pupil’s reviews or photo and sees independent group read status. Confirm all three staff roles and denial of the conflicting profile.
3. Stop the application and all writers. In a private shell set `db` to the exact source database container name from `docker ps`. Keep the local environment from step 1. Record only aggregate results. The directory below contains sensitive synthetic Auth data and images. Keep it outside Git and never print its contents.

```sh
set -eu
umask 077
backup=$(mktemp -d)
pnpm exec tsx --conditions=react-server tests/local-recovery.ts capture "$backup"
docker exec "$db" pg_dump -U supabase_admin -d postgres -Fc --data-only \
  -t auth.users -t auth.identities > "$backup/auth.dump"
docker exec "$db" pg_dump -U postgres -d postgres -Fc --data-only \
  -n eduplay_dev -T eduplay_dev._prisma_migrations > "$backup/app.dump"
```

4. Stop the source with `supabase stop --project-id "$source_id"` using its exact project ID. Start the second project as in step 1, **without setup or seeding**. Replace the local settings and `db` with those of the destination. Confirm the new ID and matching service versions. The check below requires an absent application schema, no users and no buckets. Recreate the schema from Git so the target has its own migration history. Restore only the two synthetic Auth tables needed by these email accounts. Sessions, refresh tokens and mail are outside this rehearsal.

```sh
test "$(docker exec "$db" psql -U postgres -d postgres -Atc \
  "select to_regnamespace('eduplay_dev') is null, (select count(*) from auth.users), (select count(*) from storage.buckets);")" = 't|0|0'
pnpm exec prisma migrate deploy
docker exec -i "$db" pg_restore -U supabase_admin -d postgres --single-transaction --data-only < "$backup/auth.dump"
docker exec -i "$db" pg_restore -U postgres -d postgres --single-transaction --data-only < "$backup/app.dump"
pnpm exec tsx --conditions=react-server tests/local-recovery.ts restore "$backup"
pnpm exec prisma migrate status
pnpm exec prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
```

5. Compare **before signing in** because login changes Auth timestamps. The [recovery check](../tests/local-recovery.ts) compares counts and SHA-256 digests of sorted full rows, checks Auth links, schema privileges, RLS and foreign keys, then recreates the two private buckets via Storage. It checks type and size restrictions, matches the inventory against saved references and downloads each file for byte comparison. A database dump alone cannot restore the files.
6. Stop on any error or difference. Preserve the source, investigate privately and use another empty destination for a retry. After a match, rebuild if public settings changed, start the destination app on 3711, repeat step 2 **before** adding new records, then rerun login, HTTP and assessment checks. Distinguish these new writes from the frozen comparison. Stop the app, remove only the two disposable projects and securely dispose of the private temporary files.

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

## Cutover and recovery for an existing installation

An existing installation requires its own reviewed inventory, recovery point and compatible release. Preserve application IDs, account mappings, private media, receipts and both [saved work formats](activity-contracts.md). Never run the local fixture restore against an installation with accepted writes. Pause writers on failure, preserve all later submissions and reconcile any differences before resuming. A successful synthetic rehearsal does not authorize a live switch.
