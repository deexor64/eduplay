# EduPlay

EduPlay is a web app for primary schools. Teachers turn curriculum topics into interactive activities for Grades 1–5. Pupils practise at their own pace, get immediate feedback and revisit their scored work.

A teacher can use the same sorting template to teach food groups in Science or even and odd numbers in Mathematics. The teacher chooses the items, categories and instructions. EduPlay supplies the editor, the activity player and the feedback screen.

## Who uses EduPlay?

| Role | What they can do |
| --- | --- |
| Pupil | Browse activities, practise, submit scored work, review answers, track progress and read notifications. |
| Teacher | Explore samples, create activities, preview saved work, filter the activity library and manage a profile. |
| Administrator | Use the teacher tools, register users individually or from Excel, manage roles and account status, synchronize templates and control publication. |

**Demonstrators** can browse templates and try samples. Authoring, staff previews and pupil work require a different role.

## Accounts and private images

Administrators register people individually or by Excel. Use the headings `firstName`, `lastName`, `email`, `indexNumber` and either `grade` for pupils or `role` for staff. Submit up to 100 rows without passwords. Each person gets an email link to set a password. If an import stops, retry the same rows. Use **Reset Password** on the sign-in page for expired links.

An active account with a linked profile is required. During password sign-in, the Login button shows **Signing in…** and temporarily blocks repeat submissions. Once EduPlay verifies access, the panda says **Voilà! That worked** for 800 ms before opening the portal. If the session check is temporarily unavailable, use **Retry** to check again without re-entering your password. On a shared device, choose **Sign out** before leaving.

Profile photos are private to their owner. Other screens use a built-in avatar. Upload JPEG, PNG or WebP images up to 5 MiB. Pupils can still review their own saved work after an activity is withdrawn.

## From a curriculum topic to a classroom activity

1. **Choose a format.** In **Templates**, open a sample and try it as a pupil would. Select **Template** on the sample to start creating an activity.
2. **Write the activity.** Add a section, title and instructions. Enter the content for the chosen format and attach images where supported.
3. **Set the audience.** Choose a grade, subject and difficulty. Enable **Scored** to save a pupil's result. Leave it off for practice.
4. **Preview and publish.** Saving creates an unpublished activity and opens a preview. An administrator can publish it, withdraw it, mark it deleted or restore it to an unpublished state.
5. **Learn and review.** Pupils browse the published library for their grade and earlier grades. Opening a completed activity brings up the pupil's saved work.

### Activity formats

| Template | What the teacher prepares | What the pupil does |
| --- | --- | --- |
| **Sort Items** | Named baskets and a set of words or pictures | Drags each item or selects **Choose baskets** to use a list, then checks the grouping. |
| **Fill Words** | A passage with missing words, a word bank and optional extra choices | Types words into the gaps and checks the completed passage. |
| **Name Items** | Pictures, expected names and an optional answer list | Types a name for each picture. |

All three formats share expandable instructions, reset controls, written feedback and a result screen. Use Escape or the close button to leave the guide or result screen. In practice mode, the guide displays a summary based on the pupil's current answers.

### Organizing the library

| Field | Available choices |
| --- | --- |
| Grade | 1 through 5 |
| Subject | Common, Mathematics, Science, English |
| Difficulty | Easy, Medium, Hard |
| Section | Teacher-defined text, such as “2. Living things” |
| Publication | Unpublished, published or deleted |

Teachers can search by title or section and filter by subject, grade, difficulty and status. Pupils can filter by their own completion status and see badges for new and scored activities. The library shows the newest activities first. Changing a filter returns to page one. Use **Retry** if the list fails to load.

Administrators can run **Sync Templates** again after an update to refresh template names, descriptions, types and samples. Existing lessons and pupil results stay intact.

## Practice, assessment and progress

| Mode | Feedback | Saved progress |
| --- | --- | --- |
| Template sample or teacher preview | Try the exercise and check answers | None |
| Pupil practice | Check answers, reset and try again | None |
| Scored activity | Submit answers and see a result | One server-verified result per pupil and activity |
| Review | Reopen the saved answers and score | Preserves the original record |

For scored work, complete every item before submitting. EduPlay ignores capitalization and spaces at the ends of typed answers. If a save cannot be confirmed, leave the activity open and submit the same answers again. If the activity changed, reopen it to see the new version. A saved result opens read-only. Older work keeps its original grade even when the activity details are unavailable.

The pupil dashboard summarizes completed scored activities, average score, strongest subject, subject breakdown, recent work and achievements. **Scored Completions** excludes practice. Recent work follows submission time, even after a teacher edits a lesson. The overall and subject percentages use total points earned divided by total points possible. For example, 75/100 and 25/50 combine to 100/150, or 67%. Notifications can target individuals or a group, with read status tracked per account.

## Current scope

EduPlay organizes individual activities by grade, subject and section. Class enrolment, assigned sequences of lessons, a teacher gradebook and parent accounts are outside the current feature set. The **Games** button links to a separately configured destination.

**Readiness for school use.** Supabase sign-in and private media are integrated. The server checks scored answers. The [recovery rehearsal](docs/verification.md#r4-evidence) used synthetic data. Verify the school’s own access controls, mail delivery, backups and capacity before using pupil records.

## Inside the project

The application uses Next.js App Router, React, TypeScript and Tailwind CSS. It stores curriculum content and progress in PostgreSQL through Prisma. Each activity format pairs an editor and a player with metadata and a sample.

| Location | Responsibility |
| --- | --- |
| [src/app](src/app) | Sign-in, teacher and pupil pages, and API routes |
| [src/components](src/components) | Shared interface, navigation, activity layouts and feedback |
| [src/templates](src/templates) | Editors, players and sample activities |
| [src/validators](src/validators), [src/services](src/services), [src/actions](src/actions) | Request validation, application logic and server operations |
| [prisma](prisma) | Data model and migration history |
| [public/templates](public/templates) | Template artwork and example images |

## Running EduPlay at a school

Each school can run one Next.js app on its own host or a compatible platform. All roles, API routes and server actions ship together. Supabase Cloud provides Auth, PostgreSQL and private Storage. See [school deployment](docs/deployment.md) for Docker Compose, native hosting, configuration and upgrades. Use synthetic data for evaluation.

## Local development

Use Node.js 24 and pnpm 10.34.9. With pnpm installed or enabled through Corepack, run `pnpm install --frozen-lockfile` followed by `pnpm run dev` to open the homepage. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test` and `pnpm run build` to verify the baseline.

Development uses Supabase Cloud for sign-in, PostgreSQL and private files. See the [development guide](docs/development.md#cloud-development) for the required settings. Running EduPlay requires no local Supabase stack.

## Developer documentation

- [Architecture and current behavior](docs/architecture.md) maps a request from the page to the database.
- [Refactor plan](docs/refactor-plan.md) lists work in dependency order and defines completion criteria.
- [Activity contracts](docs/activity-contracts.md) explains how to evolve templates and preserve saved answers.
- [Supabase installation and recovery](docs/supabase-migration.md) covers fresh installation and a two-project restore.
- [Verification plan](docs/verification.md) contains local checks and classroom regression scenarios.
- [Contributor and agent guidance](AGENTS.md) explains how to work in the repository.
