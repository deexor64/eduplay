# Development setup

Use Node.js 24 and pnpm 10.34.9. Run Next.js against the dedicated Supabase Cloud development project for Auth, PostgreSQL and private Storage. Normal development needs no local Supabase containers or volumes. Keep synthetic data separate from classroom data.

## Check the application locally

Use [Corepack](https://pnpm.io/10.x/installation#using-corepack) with `corepack enable pnpm` or install the version in [package.json](../package.json) directly. Confirm `pnpm --version` reports 10.34.9. When switching from npm, start in a clean checkout or move the old node_modules and .next aside. Keep local settings private. From the repository root, these checks need no service keys.

```sh
pnpm install --frozen-lockfile
pnpm run lint
pnpm run typecheck
pnpm test
pnpm run build
pnpm run dev
```

The install generates the Prisma client. pnpm may report a skipped `@tailwindcss/oxide` postinstall script. The lockfile supplies the platform binary and the verified Linux build requires no fallback download. The production build uses Next.js 16 and Turbopack. Allow network access for the registry, Prisma engines and fonts fetched by Next.js. Open [the local homepage](http://localhost:3000). Sign-in is unavailable without Supabase configuration. The legacy upload route has been removed.

[Biome](../biome.json) formats code and runs general lint checks. Use `pnpm run format src/services/media` or `pnpm run format:check src/services/media`, substituting only the paths you changed. Existing files have mixed formatting. The lint command also runs [Next.js Core Web Vitals rules](../eslint.config.mjs) via ESLint. Update dependencies with pnpm and commit the lockfile. Review dependency install scripts before extending the build allowlist in package.json.

For a production-style launch after building, run `pnpm start`. See [school deployment](deployment.md) for the optional single-app Docker build and release workflow.

The unit suite includes [V8 and V9](verification.md) as required regressions. It uses synthetic data and stubbed database calls.

## Cloud development

The existing development project uses the private `eduplay_dev` schema. With the matching cloud settings in your private `.env`, run `pnpm exec prisma migrate status` and `pnpm run dev`. The site URL is the Next.js origin. It can be localhost while all three backend services run in the cloud. Leave the existing accounts, buckets and templates in place. See [cloud verification](verification.md#cloud-verification).

### Bootstrap a new development project

Use these steps only to bootstrap a dedicated development project. The confirmed EduPlay cloud project has already been initialized. A Supabase project can label its default branch Production even when the project is used exclusively for development. Never run the seed against a school database.

1. Copy [.env.example](../.env.example) to `.env` if no file exists. Keep it out of Git. Use file permissions that limit access to your account.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to the project's HTTPS API URL. Set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the matching publishable key. Set `NEXT_PUBLIC_SITE_URL` to the application origin. Allow the exact `/auth/signin` and `/auth/setup` URLs under Auth redirect settings. Rebuild after changing public variables. For Google sign-in, enable the Google provider in Supabase and set `NEXT_PUBLIC_GOOGLE_SIGN_IN=true` before building. Keep the recovery email template pointed at the Supabase confirmation URL and configure SMTP and rate limits before batch delivery.
3. Set `DATABASE_URL` using **Connect** in the dashboard. Choose the [direct connection or session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) on port 5432. URL-encode special characters in the database password. Set the query parameter `schema=eduplay_dev`. Preserve any other connection options.
4. Set `SUPABASE_SECRET_KEY` to a server-only [secret key](https://supabase.com/docs/guides/getting-started/api-keys) from **Settings → API Keys**. The server uses this key for Auth and private Storage. Never put it in a public variable. The runtime database connection needs access to the private application tables and read access to the required columns in auth.sessions and auth.users. Separate the runtime and migration permissions before deployment.
5. Validate the schema and run the guarded setup, substituting the same project reference in both pnpm commands below. For the first run use `setup:dev`. Use `seed:dev` for a later fixture-only check.

```sh
pnpm exec prisma validate
pnpm run setup:dev --project=YOUR_PROJECT_REF
pnpm run seed:dev --project=YOUR_PROJECT_REF
```

Fresh projects apply [0_init](../prisma/migrations/0_init/migration.sql) and [1_assessment](../prisma/migrations/1_assessment/migration.sql) in order. Check [duplicate progress pairs](supabase-migration.md#assessment-upgrade) before upgrading existing data. Read [development baseline reconciliation](supabase-migration.md#r0-development-baseline-reconciliation) before using the setup on a pre-R1 schema. The setup validates the project reference against both URLs, checks for unrelated identities and buckets, applies checked-in Prisma migrations with `migrate deploy`, then runs the seed. It requires a private `eduplay_dev` schema and rejects production mode. No database reset is involved. If setup stops, inspect the reported stage and correct the configuration or fixture mismatch. Running it again reuses matching identities without changing passwords or replacing existing templates.

## Expected development state

| Resource | Expected contents |
| --- | --- |
| PostgreSQL | Eight application tables under `eduplay_dev` plus Prisma migration history. Select this schema in the dashboard table editor. |
| Auth and profiles | One administrator, one teacher, one demonstrator, two Grade 2 pupils and one Grade 4 pupil. Each Auth ID has a matching application user. |
| Templates | Sort Items, Fill Words and Name Items, each with its bundled sample. |
| Storage | Private `eduplay-profile-photos` and `eduplay-lesson-media` buckets. New buckets allow JPEG, PNG and WebP images up to 5 MiB. |

The seed confirms synthetic identities through the admin API. It generates separate random passwords and discards them. It sends no invitation emails. For future sign-in tests, set a fresh password for a test identity using the Auth dashboard. Never store it in Git. Keep database credentials and administrative keys out of browser code.

### Optional dashboard accounts

To add a Grade 2 pupil and a teacher to a synthetic development project, supply `EDUPLAY_DEMO_PASSWORD` only to the guarded seed process. It creates `student@example.com` and `teacher@example.com` with the supplied password. Omit the variable on later runs. The seed recognizes these two fixtures by their server-controlled marker and leaves existing credentials unchanged. Never commit the password or enable these accounts in a school environment.

## Optional local integration suite

Only recreate a disposable CLI stack for isolated testing. Never point fixture or recovery tests at the shared cloud database. Use Docker for [the local checks](../tests/local-supabase.ts). It writes synthetic accounts, deliberately inconsistent profiles, lessons, submissions and media. Do not use the cloud project for this suite.

1. Use a clean copy without environment files and a private shell with no inherited service settings. Outside the checkout run `supabase init` in a new directory with a unique name. Confirm the project ID has no existing containers or volumes. The rehearsal used CLI 3.6.0 with PostgreSQL 17.12.0.006 and Docker. Check the CLI version and cached image tags first. A different CLI may download different service images.
2. Use API port 57321, database port 57322 and Mailpit port 57324. Set the Auth site URL to `http://127.0.0.1:3711` and allow `http://127.0.0.1:3711/auth/setup`. Also allow the sign-in URL at that origin. Enable email confirmations and recovery. For this local stack set the hourly email limit to 100 and sign-in limit to 200. Run `supabase start -x studio,postgres-meta,imgproxy,edge-runtime,logflare,vector,supavisor,realtime` from the project directory. Confirm Auth, Storage and Mailpit are running.
3. In a private shell, set the five required settings from [.env.example](../.env.example) using the local stack's settings. Use `http://127.0.0.1:57321`, the CLI database URL on 127.0.0.1 with `?schema=eduplay_dev`, the local publishable and secret keys, and the site URL above. Keep secrets out of command history. The local guard rejects cloud URLs. Keep CLI status output private. In the app checkout run `pnpm exec prisma validate` with the local settings.
4. Run `pnpm run setup:dev --project=local`, `pnpm run seed:dev --project=local` and the setup again before adding any non-seed records. The seed deliberately stops if unexpected identities exist.
5. For browser checks add the optional accounts as described in [browser sign-in](#browser-sign-in-regression) before proceeding. Run `pnpm run build` with only the public settings. Restore the local server settings and run `pnpm start -p 3711 -H 127.0.0.1`. In a second shell with local settings run `pnpm run test:login`, `pnpm run test:local` and `pnpm exec tsx tests/local-assessment.ts` in order for V1–V10. Supply the demo password only to the browser checks and the optional seed. The suite uses generated local sessions and leaves synthetic data in this disposable stack.
6. For V11 continue to [capture and restore](supabase-migration.md#v11-local-rehearsal) before cleanup. Otherwise stop the local server and stack when done. Rebuild with your regular settings before using the application again.

### Browser sign-in regression

For [the login check](../tests/local-login.ts), use the disposable local stack above. Before adding non-seed records, supply a temporary `EDUPLAY_DEMO_PASSWORD` to `pnpm run seed:dev --project=local` to add both optional demo profiles. Keep the same temporary value available to the browser test only. Omit it from the app and build environments. A previously seeded password stays unchanged.

Use `pnpm exec playwright-core install chromium` or set `BROWSER_TEST_PATH` to a compatible Chromium executable. With the local production server running on port 3711, run `pnpm run test:login` in the test shell. It uses the real login form with a failed attempt, pupil sign-in, reload, logout and teacher sign-in. It also simulates a denied session and a temporary service outage. It restricts browser requests to the local app and Supabase API. Run `pnpm run test:local` after the login check. Neither suite requires browser access to a server key.

### Browser assessment regression

With the same disposable demo profiles, local settings and Chromium as the login check, run `pnpm exec tsx tests/local-assessment.ts` from the repository root while the local build is serving port 3711. Run it separately from `pnpm run test:local`, which temporarily changes sample metadata. Both suites create synthetic records. The [browser suite](../tests/local-assessment.ts) uses [classroom checks](../tests/local-usability.ts) for all three editors, both libraries, keyboard and emulated touch input. It also checks failed saves, repeated reads and review. The [HTTP suite](../tests/local-supabase.ts) checks transaction rollback, simultaneous submissions, changed template metadata and pupil-specific reports. Use the first run on a fresh stack for the empty dashboard and exact weighted totals. Later runs retain previously created records. Keep the source available until any recovery checks finish.
