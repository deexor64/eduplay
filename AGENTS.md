# Working on EduPlay

This guidance applies to the whole repository. EduPlay is an interactive activity platform for primary school pupils and staff. Preserve classroom behavior, pupil privacy and saved work when changing the code.

## Start here

- Read the [README](README.md) for user workflows and [architecture](docs/architecture.md) for the current implementation.
- For refactoring, find the relevant item in the [refactor plan](docs/refactor-plan.md). Keep changes focused on the requested work. The roadmap describes future work and does not authorize unrelated edits or live migrations.
- Use [activity contracts](docs/activity-contracts.md) for template or scoring work, [Supabase installation and recovery](docs/supabase-migration.md) for infrastructure work and [verification](docs/verification.md) for acceptance checks.
- Inspect the working tree before editing. Preserve user changes. Distinguish the checked-in implementation from design proposals when they differ.

## Repository conventions

- Use the pinned pnpm version and checked-in pnpm-lock.yaml. Keep all roles, API routes and server actions in one deployable Next.js app. Follow the existing TypeScript, React and Next.js App Router conventions, including the `@/` alias for `src/`. Quote paths containing route groups or brackets in shell commands.
- Keep route handlers under `src/app/api`, request schemas in `src/validators`, application logic in `src/services` and server actions in `src/actions`. Reuse shared permission and policy logic across both server entry points.
- Validate incoming data at runtime. Prefer inferred schema types and explicit result types over new `any` values. Keep server credentials and database clients out of browser modules.
- Treat [prisma/schema.prisma](prisma/schema.prisma) and migration history as the current data model. Make schema changes with new reviewed migrations. Preserve IDs, relationships, template codes and legacy payloads.
- Keep template editors, players and metadata aligned with the matching directory under `public/templates`. Verify sample, preview, pupil play and saved review when changing a format.

## Pupil data and permissions

- Use synthetic records and isolated test services. Never commit secrets, real pupil data, private images, account exports or passwords. Keep sensitive values out of logs, test snapshots and reports.
- Authorize on the server using the verified identity, current status, role and record ownership. Check publication and grade eligibility on pupil reads and submissions. Keep teacher previews separate from pupil attempts.
- For scoring changes, validate answers and compute marks on the server. Preserve historical grades. Make retries safe and keep practice, preview and sample sessions free of progress writes.
- Use Supabase Auth, PostgreSQL and private Storage. Keep Prisma migrations limited to the application schema. Preserve legacy readers and stable private media keys.

## Checks and documentation

Use Node.js 24 and pnpm 10.34.9. Run relevant checks from the root with `pnpm install --frozen-lockfile`, `pnpm exec prisma validate`, `pnpm run lint`, `pnpm run typecheck`, `pnpm test` and `pnpm run build`. Keep the [V8 and V9 regression tests](tests/classroom.test.ts) passing for completion filtering and progress summaries.

Use Biome for formatting and general lint, with ESLint for Next.js rules. Limit formatting to touched files. For packaging changes follow [school deployment](docs/deployment.md) and repeat the container checks. Keep server secrets out of build arguments and the image.

See [development setup](docs/development.md) before working with a database. Use Supabase Cloud for normal development. Keep the synthetic local integration and recovery suites on disposable local stacks with the app on port 3711. Never point those suites at the shared cloud project. V11 requires a second empty project and comparison before sign-in. Keep dumps, manifests and private objects outside the checkout. The development schema is `eduplay_dev`. Use the guarded setup for synthetic fixtures only. Keep the schema private and maintain row-level security on application tables. Do not run reset commands on cloud projects. Routine lint, test and build checks require no remote writes.

For documentation changes, verify relative links, referenced source paths and `git diff --check`. For application changes, run the affected verification scenarios and report what passed, failed or could not be exercised. Do not claim live integration coverage from a build with dummy settings.

Update the README when user-visible behavior changes. Keep deployment details in the appropriate technical document. Update the architecture and verification notes when implementation or commands change. Mark a refactor item complete only with supporting evidence.

## Code Readability

All generated code must prioritize human readability, maintainability, and clarity.

- **Formatting:** Use consistent indentation, spacing, and line breaks. Avoid overly compressed or unnecessarily dense code.
- **Naming:** Use descriptive names for variables, functions, classes, and types. Avoid ambiguous abbreviations.
- **Comments:** Add meaningful comments explaining _why_ something is done, particularly for complex logic, non-obvious decisions, and workarounds. Avoid redundant comments that simply repeat the code.
- **Documentation:** Document public APIs, exported functions, complex types, and non-obvious behavior using concise JSDoc comments where appropriate.
- **Functions:** Keep functions focused on a single responsibility. Prefer smaller, understandable functions over deeply nested logic.
- **Types:** Prefer explicit, meaningful TypeScript types. Avoid `any` and unnecessary type assertions.
- **Structure:** Group related logic together. Use whitespace and logical sections to make code easy to scan.
- **Simplicity:** Prefer straightforward implementations over clever, overly abstract, or unnecessarily complicated solutions.

Never sacrifice readability merely to reduce line count or minimize the amount of code.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
