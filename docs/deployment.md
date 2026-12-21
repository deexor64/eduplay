# Running EduPlay at a school

Deploy one Next.js application per school. It serves pupils, teachers, administrators and demonstrators, including API routes and server actions. Choose a Docker host, a container platform or a Node.js 24 host with full Next.js support. A static file host cannot run these server operations. Supabase Cloud provides Auth, PostgreSQL and Storage separately. The application container holds no persistent classroom records.

Use synthetic records for evaluation. The [local recovery rehearsal](verification.md#r4-evidence) excludes production role checks, hosted mail, capacity testing and school backups. For development and disposable fixtures use [development setup](development.md).

## Prepare the school's Supabase project

1. Use a dedicated project and a private application schema such as `eduplay`. Keep it outside the schemas exposed by the Data API. Deny schema access to browser roles. Keep the [initial migration](../prisma/migrations/0_init/migration.sql) and its row-level security intact. If the database already contains work, review [upgrade and recovery requirements](supabase-migration.md#assessment-upgrade) before applying any migration.
2. Set the Auth site URL to the school's HTTPS origin. Allow that origin's exact `/auth/setup` and `/auth/signin` redirect URLs. Configure email confirmation, recovery emails, SMTP and rate limits. Enable Google in Supabase only if the school uses it.
3. Create private buckets named `eduplay-profile-photos` and `eduplay-lesson-media`. Limit each to JPEG, PNG and WebP and 5 MiB per file. Leave browser access disabled. The server handles authorized uploads and reads.
4. Use separate migration and runtime database roles. Follow the [Supabase Prisma connection guide](https://supabase.com/docs/guides/database/prisma) for host and pooler details. URL-encode credentials, use TLS and include the same `schema=eduplay` query parameter in both URLs. Use a direct or session connection on 5432 for migrations. Budget runtime connections across all processes.
5. After migrating, have the database administrator grant the runtime role schema usage and required application DML with role-specific RLS policies. The initial migration enables RLS without granting runtime policies. Also verify read access to `auth.sessions` (id, user_id, not_after) and `auth.users` (id, email, deleted_at, raw_app_meta_data) for [session checks](../src/lib/utils/userPermissionCheck.ts) and [registration recovery](../src/services/register/registerService.ts). Test the restricted role with V1–V4 before opening access. Keep ownership, DDL and browser grants separate.

## Build and runtime settings

Start from the names in [.env.example](../.env.example). Replace the development schema, localhost origin and placeholders. Supply only public values to a clean build workspace. [Next.js inlines public variables](https://nextjs.org/docs/app/guides/self-hosting#environment-variables) during the build. Rebuild for another school or after changing a public setting.

| When | Setting | Value |
| --- | --- | --- |
| Build | `NEXT_PUBLIC_SUPABASE_URL` | Project HTTPS API URL |
| Build | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Matching browser publishable key |
| Build | `NEXT_PUBLIC_SITE_URL` | School origin used in account setup links |
| Build | `NEXT_PUBLIC_GOOGLE_SIGN_IN` | Optional, defaults to `false` |
| Build | `NEXT_PUBLIC_GAME_URL` | Optional Games destination, defaults to home |
| Server runtime | `DATABASE_URL` | Restricted Prisma runtime connection |
| Server runtime | `SUPABASE_SECRET_KEY` | Project secret for Auth administration and private Storage |
| Migration job only | `DATABASE_URL` | Privileged migration connection, scoped to this job |

Use a secret manager or access-restricted files outside the repository. Keep credentials out of build arguments, images, shell history, logs and support reports. Avoid printing resolved Compose configuration or container environments. Recreate the running service after rotating runtime settings. The Docker build context uses an [allowlist](../.dockerignore). Keep private files out of src and public.

## Build and start

### Docker Compose

Use Docker with Compose v2 or later. From the project root, create a private file outside the checkout containing the five public settings. Use a second private file for the two runtime settings. Compose gives exported shell variables precedence, so use a clean shell. Run the migration step below before starting a new release.

```sh
docker compose --env-file ../school.public.env build
# After the migration and role checks
docker compose --env-file ../school.public.env --env-file ../school.runtime.env up -d --no-build
docker compose ps
```

[Compose](../compose.yaml) exposes the application on loopback port 3000. Set `EDUPLAY_PORT` to change the host port. Put an HTTPS reverse proxy in front, preserve the external host and protocol for server actions and allow 5 MiB image requests. Disable shared caching for authenticated responses. Keep request bodies, authorization headers and private media query strings out of access logs.

On a container platform, build the [Dockerfile](../Dockerfile) with the public arguments above, inject both runtime secrets and route traffic to port 3000 or the platform's `PORT`. The [standalone server](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) runs as the node user. Keep `.next/cache` writable for image optimization. There is no database or migration process in the runtime image.

### Native Node.js or managed Next.js

Use the pinned pnpm version from [development setup](development.md). Install with `pnpm install --frozen-lockfile` including development dependencies. Run `pnpm run build` with the public settings and leave `EDUPLAY_STANDALONE` unset. Provide network access for package downloads, Prisma engines and Google Fonts. Run `pnpm start` from the project root with runtime settings or use the platform's Next.js launcher. Retain public assets and the traced template metadata. Verify that the platform supports Prisma, Sharp, server actions and the upload size.

## Migrations and first sign-in

Before deploying R2 over existing work, pause old writers and complete the [assessment upgrade checks](supabase-migration.md#assessment-upgrade). Keep the app and schema versions together. Older builds cannot read the new exercises or snapshots.

Use a trusted release job with the same revision, Node.js 24 and the pinned pnpm. Install from the frozen lockfile. Run these commands once per release with only the migration job's database connection. Confirm the target privately first.

```sh
pnpm exec prisma validate
pnpm exec prisma migrate deploy
pnpm exec prisma migrate status
```

Require a current migration status. Stop on failures or unexpected history. Never run development setup, fixture seeding, schema resets or `db push` against a school project.

On a fresh installation, the operator must provision the first administrator. Create and confirm a Supabase Auth identity through the approved account setup flow. Verify its UUID independently. In a trusted Prisma session create an active User with that UUID in `authId`, the matching email and names. In the same nested write create its Teacher with a unique indexNumber and role `ADMIN`. Let Prisma generate the application IDs. Verify there is exactly one linked profile and no Student for that User. See the [model](../prisma/schema.prisma). Subsequent registrations use the administrator portal.

Sign in and use **Sync Templates** twice on the Templates page. Expect one entry per format and unchanged existing samples. Exercise all three samples and previews, private uploads and saved review with synthetic accounts. Follow [V0–V4](verification.md) and verify recovery email delivery and any configured OAuth flow on the target domain.

## Upgrades and sizing

- Record the revision, public configuration and last working image or native release. Back up application records, Auth mappings and private files and rehearse restoration. Test upgrades on isolated data. Review migrations for compatibility and arrange a write pause if needed.
- Build the new release, run the migration job once, verify runtime privileges, then replace the app. Repeat sign-in, template, image and saved-work checks before resuming use. If a release fails, pause writes and restore the last compatible app and configuration. If schema or data changes prevent rollback, reconcile accepted writes using the [recovery plan](supabase-migration.md#cutover-and-recovery-for-an-existing-installation).
- Plan for up to about 1,000 concurrent users per school. Capacity is unverified. Rehearse synchronized sign-ins, classroom browsing, uploads and submissions against the chosen host and Supabase plan using synthetic accounts. Measure latency, errors, CPU, memory, connection pool waits, Auth rate limits and Storage throughput. Tune pool limits and instance resources against measured demand before rollout.
