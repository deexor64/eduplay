import { randomBytes, createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { supabaseServer } from "@/lib/supabaseServer";
import type { Registration } from "@/validators/register/registerValidator";

type LinkedAccount = Prisma.UserGetPayload<{ include: { student: true; teacher: true } }>;
type RegistrationIdentity = { id: string; marker: string | null; sent: boolean | null };

function matchesRegistration(account: LinkedAccount, row: Registration, authId: string) {
  if (account.authId !== authId || account.email !== row.email || account.status !== "ACTIVE")
    return false;
  if (account.firstName !== row.firstName || account.lastName !== row.lastName) return false;

  if ("role" in row) {
    return (
      !account.student &&
      account.teacher?.indexNumber === row.indexNumber &&
      account.teacher.role === row.role
    );
  }
  return (
    !account.teacher &&
    account.student?.indexNumber === row.indexNumber &&
    account.student.grade === row.grade
  );
}

// The provider's server-only marker binds a retry to exactly the original row.
// Never adopt an existing Auth identity on the strength of its email alone.
async function preflight(row: Registration) {
  const marker = createHash("sha256").update(JSON.stringify(row)).digest("hex");
  const indexNumber = { equals: row.indexNumber, mode: "insensitive" as const };
  const accounts = await prisma.user.findMany({
    where: {
      OR: [
        { email: { equals: row.email, mode: "insensitive" } },
        "role" in row ? { teacher: { indexNumber } } : { student: { indexNumber } },
      ],
    },
    include: { student: true, teacher: true },
  });
  const identities = await prisma.$queryRaw<RegistrationIdentity[]>`
    SELECT id, raw_app_meta_data->>'eduplay_registration' AS marker,
           raw_app_meta_data->>'eduplay_sent' = 'true' AS sent
    FROM auth.users WHERE lower(email) = ${row.email} AND deleted_at IS NULL`;
  const identity = identities[0];
  const account = accounts[0];
  if (identities.length > 1 || accounts.length > 1) return null;
  if (identity && identity.marker !== marker) return null;
  if (account && (!identity || !matchesRegistration(account, row, identity.id))) return null;
  return { row, marker, identity, linked: !!account };
}

type Plan = NonNullable<Awaited<ReturnType<typeof preflight>>>;
type Auth = ReturnType<typeof supabaseServer>["auth"];

async function linkAccount(auth: Auth, { row, identity, marker, linked }: Plan) {
  const { email, firstName, lastName, indexNumber } = row;
  let authId = identity?.id;
  if (!authId) {
    const result = await auth.admin.createUser({
      email,
      password: randomBytes(32).toString("base64url"),
      app_metadata: { eduplay_registration: marker },
    });
    if (result.error) throw result.error;
    authId = result.data.user.id;
  }

  // Nested creation keeps the application account and its profile atomic.
  if (!linked) {
    const profile =
      "role" in row
        ? { teacher: { create: { indexNumber, role: row.role } } }
        : { student: { create: { indexNumber, grade: row.grade } } };
    await prisma.user.create({ data: { authId, firstName, lastName, email, ...profile } });
  }
  return authId;
}

async function sendSetup(auth: Auth, authId: string, email: string, redirectTo: string) {
  const delivery = await auth.resetPasswordForEmail(email, { redirectTo });
  if (delivery.error) throw delivery.error;
  const marked = await auth.admin.updateUserById(authId, { app_metadata: { eduplay_sent: true } });
  if (marked.error) throw marked.error;
}

/** Preflight the entire import, then resume each row at its first unfinished step. */
export default async function registerService(rows: Registration[]) {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return { status: false, data: "Configure the setup link destination first." };
  const redirectTo = new URL("/auth/setup", site).href;
  const plans = [];
  for (const [i, row] of rows.entries()) {
    const plan = await preflight(row);
    if (!plan)
      return { status: false, data: `Account conflict at record ${i + 1}. No changes made.` };
    plans.push(plan);
  }

  const auth = supabaseServer().auth;
  let sent = 0;
  for (const [i, plan] of plans.entries()) {
    try {
      const authId = await linkAccount(auth, plan);
      if (!plan.identity?.sent) {
        await sendSetup(auth, authId, plan.row.email, redirectTo);
        sent++;
      }
    } catch {
      return {
        status: false,
        data: `Stopped at record ${i + 1}. Retry the same rows to resume setup.`,
      };
    }
  }
  return { status: true, data: `${rows.length} linked accounts. ${sent} setup emails requested.` };
}
