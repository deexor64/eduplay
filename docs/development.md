# Development setup

R0 uses Node.js 24, npm 11 and a dedicated Supabase Cloud project. Next.js runs on your computer. No additional Docker containers are needed. Keep synthetic data separate from classroom data.

## Check the application locally

From the repository root, run these commands without any service keys.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

The install generates the Prisma client. The production build uses Next.js 16 and Turbopack. Allow network access for npm and the fonts fetched by Next.js. Open [the local homepage](http://localhost:3000). A fresh development setup shows a sign-in unavailable message until R1 connects Supabase Auth. The legacy upload endpoint responds with HTTP 503 when its credentials are absent. Do not provision the retired services to bypass this state.

The test runner executes the assertions for two known reporting defects as TODOs. Check the summary for failures separately from the TODO count. See [V8 and V9](verification.md). Tests use synthetic data and stubbed database calls.

## Prepare an isolated Supabase project

Use these steps only to bootstrap a dedicated development project. The confirmed EduPlay cloud project has already been initialized. A Supabase project can label its default branch Production even when the project is used exclusively for development. Never run the seed against a school database.

1. Copy [.env.example](../.env.example) to `.env` if no file exists. Keep it out of Git. Use file permissions that limit access to your account.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to the project's HTTPS API URL. Its host begins with the project reference shown in the dashboard.
3. Set `DATABASE_URL` using **Connect** in the dashboard. Choose the [direct connection or session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) on port 5432. URL-encode special characters in the database password. Set the query parameter `schema=eduplay_dev`. Preserve any other connection options.
4. Set `SUPABASE_SECRET_KEY` to a server-only [secret key](https://supabase.com/docs/guides/getting-started/api-keys) from **Settings → API Keys**. Use a dedicated key for setup. Never put it in a public variable. Prisma needs the database URL, while the seed uses this separate key to administer Auth and Storage.
5. Validate the schema and run the guarded setup, substituting the same project reference in both npm commands below. For the first run use `setup:dev`. Use `seed:dev` for a later fixture-only check.

```sh
npx prisma validate
npm run setup:dev -- --project=YOUR_PROJECT_REF
npm run seed:dev -- --project=YOUR_PROJECT_REF
```

The setup validates the project reference against both URLs, checks for unrelated identities and buckets, applies checked-in Prisma migrations with `migrate deploy`, then runs the seed. It requires a private `eduplay_dev` schema and rejects production mode. No database reset is involved. If setup stops, inspect the reported stage and correct the configuration or fixture mismatch. Running it again reuses matching identities without changing passwords or replacing existing templates.

## Expected development state

| Resource | Expected contents |
| --- | --- |
| PostgreSQL | Eight application tables under `eduplay_dev` plus Prisma migration history. Select this schema in the dashboard table editor. |
| Auth and profiles | One administrator, one teacher, one demonstrator, two Grade 2 pupils and one Grade 4 pupil. Each Auth ID has a matching application user. |
| Templates | Sort Items, Fill Words and Name Items, each with its bundled sample. |
| Storage | Private `eduplay-profile-photos` and `eduplay-lesson-media` buckets. New buckets allow JPEG, PNG and WebP images up to 5 MiB. |

The seed confirms synthetic identities through the admin API. It generates separate random passwords and discards them. It sends no invitation emails. For future sign-in tests, set a fresh password for a test identity using the Auth dashboard. Never store it in Git. Keep database credentials and administrative keys out of browser code.

R1 will implement the sign-in and storage flows. It will also need to enforce role and ownership checks on server operations. A working seed alone does not verify classroom access.
