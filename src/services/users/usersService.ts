import { prisma } from "@/lib/prisma";
import { supabaseServer } from "@/lib/supabaseServer";
import type { UserFilters } from "@/validators/users/usersValidator";

const accountFields = {
  select: {
    userID: true,
    firstName: true,
    lastName: true,
    email: true,
    authId: true,
    status: true,
    createdAt: true,
  },
} as const;

async function listProfiles(filters: UserFilters) {
  const [firstName, lastName] = filters.fullName?.split(" ") ?? [];
  const contains = (value?: string) =>
    value ? { contains: value, mode: "insensitive" as const } : undefined;
  const common = {
    indexNumber: filters.indexNumber,
    user: {
      firstName: contains(firstName),
      lastName: contains(lastName),
      email: contains(filters.email),
      status: filters.status,
    },
  };
  const page = { skip: (filters.page - 1) * filters.limit, take: filters.limit };
  if (filters.userListType === "TEACHER") {
    const where = { ...common, role: filters.role };
    const select = { indexNumber: true, role: true, user: accountFields };
    return prisma.$transaction([
      prisma.teacher.findMany({ ...page, where, select }),
      prisma.teacher.count({ where }),
    ]);
  }
  const where = { ...common, grade: filters.grade };
  const select = { indexNumber: true, grade: true, user: accountFields };
  return prisma.$transaction([
    prisma.student.findMany({ ...page, where, select }),
    prisma.student.count({ where }),
  ]);
}

/** Administrative listings expose verification status without exposing photo keys or Auth IDs. */
export default async function usersService(filters: UserFilters) {
  const [profiles, total] = await listProfiles(filters);
  const admin = supabaseServer().auth.admin;
  const recent = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const accounts = await Promise.all(
    profiles.map(async ({ user, ...profile }) => {
      const { authId, createdAt, ...details } = user;
      const identity = authId ? (await admin.getUserById(authId)).data.user : null;
      return {
        ...profile,
        newUser: createdAt.getTime() >= recent,
        user: {
          ...details,
          displayPicUrl: "/images/avatar.png",
          verified: Boolean(identity?.email_confirmed_at),
        },
      };
    }),
  );
  const users = accounts.filter(
    ({ user }) => !filters.verified || user.verified === (filters.verified === "VERIFIED"),
  );
  return { status: true, data: { users, total } };
}
