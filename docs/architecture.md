# EduPlay architecture

This page describes the application after R0. The [refactor plan](refactor-plan.md) describes proposed changes. Start at the [product overview](../README.md) for a classroom walkthrough.

## Request paths

```text
Teacher or pupil page
  ├─ React components → fetch → App Router handler → validator → service → Prisma → PostgreSQL
  ├─ React components → server action → permission check → database or identity service
  └─ Editor or profile → upload hook → file service → URL stored with application data
```

The route groups `(withnavigator)` and `(nonavigator)` control layout. They do not appear in URLs. The latter keeps the editor and player separate from the portal navigation.

| Workflow | Page or component | Server entry point | Record affected |
| --- | --- | --- | --- |
| Sign in and load profile | `/auth/signin`, `AuthProvider` | `GET /api/profile`, `getNavigatorInfo` | User and linked staff or pupil record |
| Register and administer | `/teacher/register`, `/teacher/users` | `POST /api/register`, `GET /api/users`, `updateUserInfo`, `updateUserStatus` | User, Teacher or Student |
| Browse and sample | `/teacher/templates` | `GET /api/templates`, `GET /api/templates/sample`, `syncTemplates` | Template |
| Create and preview | `CreateActivityLayout`, `ViewActivityLayout` | `POST /api/activities`, `GET /api/activities/[activityID]` | Activity |
| Publish and discover | `/teacher/activities`, `/student/activities` | `updateActivityStatus`, `GET /api/activities` | Activity and completion markers |
| Submit and review | `/student/activities/[activityID]`, `/student/progress/[progressID]` | `POST /api/progress`, `GET /api/progress/[progressID]` | Progress |
| Summarize results | `/student/progress` | `GET /api/progress` | Progress joined to Activity |
| Read messages | `/student/notifications`, teacher profile | `GET /api/notifications`, `GET /api/profile`, `markNotificationAsRead` | Notification and NotificationRead |

## Development environment

The [development setup](development.md) initializes a private Supabase PostgreSQL schema, Auth fixtures and private Storage buckets. Synthetic Auth identities link to application users by UUID. Database access for the seed uses the migration owner. Browser roles have no schema usage, and the application tables have row-level security enabled without browser policies. Access rules for normal users are R1 work.

Next.js 16 builds without credentials. The legacy sign-in and file handlers below still serve configured installations. Without their settings, the portal displays a sign-in unavailable message and the upload API returns 503. Supabase sign-in and file access through EduPlay are pending R1.

## Identity and permissions

[AuthProvider](../src/contexts/AuthProvider.tsx) reads Firebase claims and controls navigation. API validators extract the bearer token and server actions receive a token argument. Both use [userPermissionCheck](../src/lib/utils/userPermissionCheck.ts) to verify identity and compare claims.

The application distinguishes `STUDENT` and `TEACHER` account types. Teacher roles are `ADMIN`, `TEACHER` and `DEMONSTRATOR`. Account status is `ACTIVE`, `SUSPENDED` or `DELETED`. Some screens and endpoints differ on which roles or statuses they accept. A successful token check alone does not establish ownership of the requested record.

[Registration](../src/services/register/registerService.ts) writes Firebase credentials and claims before creating a database user and linked profile. A failure between systems can leave an incomplete account. The user ID stored during registration is the Firebase UID, even though the Prisma field has a UUID default. Audit validators that assume every user ID is a UUID.

## Data relationships

The [Prisma schema](../prisma/schema.prisma) defines eight application models.

| Relationship | Meaning |
| --- | --- |
| `User.userID` → `Teacher.userID` or `Student.userID` | Each profile link is unique. The application is responsible for associating the correct profile type. |
| `Teacher.teacherID` → `Activity.createdBy` | Records the author. The staff library is shared. |
| `Template.templateCode` → `Activity.templateCode` | Connects stored activity JSON to a specific editor and player. |
| `Student.studentID` → `Progress.progressFor` | Identifies the pupil who submitted work. |
| `Activity.activityID` → `Progress.progressOf` | Identifies the activity. The current schema allows multiple rows for a pupil and activity pair. |
| `Notification` → `NotificationRead` ← `User` | A unique message and user pair records a read receipt. A notification can target a pupil, staff member or group. |

Activity status changes preserve the row. The [scheduled cleanup handler](../src/app/api/crons/cleanup/route.ts) currently returns success without deleting records. Retention rules and dependencies need review before enabling deletion.

## Template lifecycle

1. [Template synchronization](../src/actions/templates/syncTemplates.ts) scans template directories and inserts missing metadata. Existing rows are skipped. Changing a sample in source leaves the stored copy unchanged.
2. [CreateActivityLayout](../src/components/templates/CreateActivityLayout.tsx) loads the editor by template code. The editor validates its fields, stages files and replaces temporary references after upload. The service saves the resulting JSON in `Activity.activityData`.
3. [ViewActivityLayout](../src/components/templates/ViewActivityLayout.tsx) loads the player in `SAMPLE`, `PREVIEW`, `VIEW` or `PROGRESS` mode. Only scored pupil sessions attempt a progress write.
4. Today, the player calculates the score. The [progress service](../src/services/progress/createProgressService.ts) stores it with the answer state. Review combines that state with current activity metadata. See [activity contracts](activity-contracts.md) for the planned separation.

## Integration boundaries

| Area | Source and behavior |
| --- | --- |
| Persistence | [Prisma client](../src/lib/prisma.ts) and [migration history](../prisma/migrations) manage application records. |
| Identity | [Browser client](../src/lib/firebaseClient.ts) and [server identity client](../src/lib/firebaseAdmin.ts) handle sign-in, claims and account updates. |
| Media | The [upload hook](../src/hooks/useFileStoreUploader.ts) uses the same EdgeStore bucket for activity images and pupil photos. Stored URLs can also appear inside saved JSON. |
| Guidance | The [guide UI](../src/components/templates/view/Guide.tsx) displays a local summary. R0 removed the unused AI endpoint and dependency. |

## Target architecture

The [Supabase migration](supabase-migration.md) replaces all three service integrations. The current code above remains the baseline until the corresponding changes land.

| Responsibility | Target | Application boundary |
| --- | --- | --- |
| Sign-in and sessions | Supabase Auth | Next.js verifies the session and resolves the linked user, role and account status. |
| Application records | Supabase PostgreSQL | Prisma initially manages application tables. Server operations enforce access and calculate scores. |
| Uploaded files | Supabase Storage | Separate private pupil photos from lesson media. Store stable object references in application records. |

R0 established an isolated environment for these services. R1 completes the application integrations. R4 handles any existing data and the live switch.
