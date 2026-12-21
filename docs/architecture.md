# EduPlay architecture

This page describes the application after [R5 cleanup](refactor-plan.md). Start at the [product overview](../README.md) for a classroom walkthrough.

## Deployment boundary

Each school deploys one Next.js application containing every portal, route handler and server action. Supabase Cloud remains external. Prisma accesses PostgreSQL from the server. Development and native hosting use the normal Next.js output. The [Dockerfile](../Dockerfile) opts into standalone output with [file tracing](../next.config.ts) for template metadata, copies the public directory and Next static assets, and starts the server as a non-root user. Uploaded media and saved work live outside the container. [School deployment](deployment.md) covers settings, upgrades and sizing.

## Request paths

```text
Teacher or pupil page
  ├─ React components → fetch → App Router handler → validator → service → Prisma → PostgreSQL
  ├─ React components → server action → permission check → database or identity service
  └─ Editor or profile → upload hook → /api/media → private Storage → stable key in application data
```

The route groups `(withnavigator)` and `(nonavigator)` control layout. They do not appear in URLs. The latter keeps the editor and player separate from the portal navigation.

| Workflow | Page or component | Server entry point | Record affected |
| --- | --- | --- | --- |
| Sign in and load profile | `/auth/signin`, `AuthProvider` | `GET /api/session`, `GET /api/profile`, `getNavigatorInfo` | User and linked staff or pupil record |
| Register and administer | `/teacher/register`, `/teacher/users` | `POST /api/register`, `GET /api/users`, `updateUserInfo`, `updateUserStatus` | User, Teacher or Student |
| Browse and sample | `/teacher/templates` | `GET /api/templates`, `GET /api/templates/sample`, `syncTemplates` | Template |
| Create and preview | `CreateActivityLayout`, `ViewActivityLayout` | `POST /api/activities`, `GET /api/activities/[activityID]` | Activity |
| Publish and discover | `/teacher/activities`, `/student/activities` | `updateActivityStatus`, `GET /api/activities` | Activity and completion markers |
| Submit and review | `/student/activities/[activityID]`, `/student/progress/[progressID]` | `POST /api/progress`, `GET /api/progress/[progressID]` | Progress |
| Summarize results | `/student/progress` | `GET /api/progress` | Progress joined to Activity |
| Read messages | `/student/notifications`, teacher profile | `GET /api/notifications`, `GET /api/profile`, `markNotificationAsRead` | Notification and NotificationRead |

## Development environment

The [development setup](development.md#cloud-development) uses Supabase Cloud for synthetic identities, two private buckets and eight Prisma tables. Local Supabase stacks are reserved for isolated rehearsals. The [initial migration](../prisma/migrations/0_init/migration.sql) enables row-level security on each table. Browser roles have no schema access or policies. Server checks are essential because the development database owner can bypass RLS. Building without settings is supported. Sign-in requires the public URL and publishable key.

## Identity and permissions

The [root layout](../src/app/layout.tsx) shares one [AuthProvider](../src/contexts/AuthProvider.tsx) across sign-in and both portals. Its Supabase listener requests [the session route](../src/app/api/session/route.ts) once for sign-in and stays mounted through the redirect. A restored session can trigger both SIGNED_IN and INITIAL_SESSION. The listener skips the duplicate initial event for the same token. It cancels obsolete requests on subsequent events and clears the previous identity on logout or account switch. The homepage and password setup run outside this subscription. The [sign-in page](../src/app/auth/signin/page.tsx) starts its 800 ms confirmation timer only after a password submission and successful session verification. Restored sessions redirect immediately.

The session endpoint returns 401 for an invalid session or an ineligible account. If Auth is temporarily unreachable or the database check throws, the endpoint returns 503. The browser retries the session read once after 500 ms on network failures and server errors. A persistent failure offers retry or sign-out. A denied request never grants access or triggers an automatic password submission.

Each portal layout uses AuthGuard to decide what to render. This in-memory identity is for navigation. Browser code obtains the latest access token for each API call and server action. Only the [server client](../src/lib/supabaseServer.ts) uses the secret key.

[The permission helper](../src/lib/utils/userPermissionCheck.ts) verifies the token with Auth, requires a confirmed email and checks the live session, active User and both possible profile links in one parameterized PostgreSQL query per operation. It rejects suspended, deleted, unlinked or ambiguous accounts. Staff need an allowed database role. Pupil profiles need a grade from 1 through 5. User.userID remains the stable application identifier. Prisma reads auth.sessions for logout and auth.users for registration recovery. Prisma migrations own neither provider table.

- Administrators manage accounts, sync templates and publish activities. Teachers and administrators share authoring and preview. Demonstrators can browse and play samples.
- [Eligibility](../src/services/activities/eligibility.ts) limits pupils to published work up to their grade. Staff detail requests explicitly select preview. A submission takes a shared lock on the activity and checks eligibility and scored mode before writing. [Saved reviews](../src/services/progress/getProgressService.ts) check pupil ownership independently of current publication. Profile, progress summary and notifications derive their scope from the session.
- [Registration](../src/services/register/registerService.ts) checks conflicts for the entire batch. An Auth administrator creates an identity with a discarded random credential and a server-controlled fingerprint of the normalized row. A nested Prisma write links the account and profile. Supabase sends a one-time recovery link. Retries reuse only matching registrations. An interrupted email acknowledgement may cause a replacement link on retry.

## Data relationships

The [Prisma schema](../prisma/schema.prisma) defines eight application models.

| Relationship | Meaning |
| --- | --- |
| `User.userID` → `Teacher.userID` or `Student.userID` | Each profile link is unique. The application is responsible for associating the correct profile type. |
| `Teacher.teacherID` → `Activity.createdBy` | Records the author. The staff library is shared. |
| `Template.templateCode` → `Activity.templateCode` | Connects stored activity JSON to a specific editor and player. |
| `Student.studentID` → `Progress.progressFor` | Identifies the pupil who submitted work. |
| `Activity.activityID` → `Progress.progressOf` | Identifies the activity. A composite unique index permits one result per pupil and activity. |
| `Notification` → `NotificationRead` ← `User` | A unique message and user pair records a read receipt. A notification can target a pupil, staff member or group. |

Activity status changes preserve the row. There is no scheduled deletion job. The [recovery rehearsal](supabase-migration.md#v11-local-rehearsal) checks these rows alongside saved work, account links and private objects.

## Activity lists and progress

The [shared library](../src/components/activity/ActivityLibrary.tsx) resets pagination when filters change, debounces text searches and uses the server total for navigation. [Portal reads](../src/hooks/usePortalData.ts) cancel obsolete requests and allow retries with the same filters. Staff retain publication filters and administrators retain status actions.

The [list service](../src/services/activities/activitiesService.ts) combines eligibility and search with a progress relation scoped to the authenticated pupil. Completed requires a matching row. Not Completed requires its absence, so practice stays in that set. Count and page selection share the same conditions. Ordering is newest creation time first, then ascending activity ID. Only a pupil sees their own review ID.

The [dashboard](../src/services/progress/progressService.ts) reads the pupil’s saved marks, submission times and linked titles and subjects. The latest five submissions appear first, with ascending progress ID breaking ties. Subject and overall percentages each round once after summing points. A record with a nonpositive maximum still counts as a completion and keeps its original mark, but contributes no points to either sum. No possible points yields 0% and no eligible best subject. Subject percentages determine subject badges. Reviews retain their own R2 snapshot rules.

## Template lifecycle

1. [Template synchronization](../src/actions/templates/syncTemplates.ts) is administrator-only. It checks folder and sample codes and validates every bundled sample before one transaction upserts the title, description, type and original sample JSON by code. Invalid samples or write conflicts leave the catalogue unchanged. Sync leaves absent codes, template IDs, teacher activities and progress intact. The development seed still only inserts missing templates.
2. [CreateActivityLayout](../src/components/templates/CreateActivityLayout.tsx) loads the editor by template code. The editor validates its fields, stages files and replaces temporary references after upload. The service saves the resulting JSON in `Activity.activityData`.
3. [ViewActivityLayout](../src/components/templates/ViewActivityLayout.tsx) loads the player in `SAMPLE`, `PREVIEW`, `VIEW` or `PROGRESS` mode. Only scored pupil sessions attempt a progress write.
4. The [template contracts](../src/services/assessment/contracts.ts) convert editor data and unversioned records into a prompt and a separate answer key. Practice, preview and sample checks use the local key. Scored pupil reads omit it and replace image paths with item references.
5. The [progress service](../src/services/progress/createProgressService.ts) locks the activity against edits and the pupil against concurrent attempts. It checks the current account, grade, publication, scored mode, revision and complete answer set before grading. The [assessment migration](../prisma/migrations/1_assessment/migration.sql) advances the revision on content changes. Publication changes alone do not advance it.
6. The service stores the original metadata, prompt, responses and feedback with the grade. Identical retries return that result. Reviews use the [saved snapshot or legacy reader](../src/services/assessment/review.ts). See [activity contracts](activity-contracts.md) for the data formats and fallback behavior.

## Private media

[Uploads](../src/app/api/media/route.ts) use raw image bodies. Active pupils and staff authors can upload their own photos. Only authors can upload lesson media. [Validation](../src/validators/media/image.ts) caps the stream at 5 MiB, checks the declared type against the decoder, limits pixels and re-encodes static JPEG, PNG and WebP files without their original metadata.

Records store a category, Auth ID and random object filename. [PrivateImage](../src/components/shared/PrivateImage.tsx) fetches bytes with a bearer token and revokes the temporary browser URL when done. [Read checks](../src/services/media/access.ts) require the current owner's saved photo or a lesson reference on an authorized activity. Scored picture requests resolve the item against the eligible lesson. Version 1 reviews authorize only image fields in the owner’s server-written snapshot. Unversioned JSON came from pupils, so those reviews still require a matching source lesson reference. Bundled artwork remains local. Legacy remote URLs are preserved in the database and remain unavailable for display. The fresh installation uses bundled artwork and private object keys.
