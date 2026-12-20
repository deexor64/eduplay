import { z } from "zod";
import { TeacherRole, UserType } from "@prisma/client";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

const text = z.string().trim().min(1).max(80);
const common = z.object({
  firstName: text,
  lastName: text,
  email: z.string().trim().email().max(254).toLowerCase(),
  indexNumber: text,
});
const teacher = common
  .extend({ role: text.toUpperCase().pipe(z.nativeEnum(TeacherRole)) })
  .strict();
const pupil = common
  .extend({
    grade: z
      .string()
      .regex(/^[1-5]$/)
      .transform(Number),
  })
  .strict();
export type Registration = z.infer<typeof teacher> | z.infer<typeof pupil>;

export function parseBatch(type: UserType, input: unknown) {
  const result = z
    .array(type === "TEACHER" ? teacher : pupil)
    .min(1)
    .max(100)
    .safeParse(input);
  if (!result.success)
    return {
      status: false,
      data: "Check columns and values. Submit 1–100 rows without passwords.",
    } as const;
  const emails = new Set<string>();
  const indices = new Set<string>();
  for (const [i, row] of result.data.entries()) {
    const index = row.indexNumber.toLowerCase();
    if (emails.has(row.email) || indices.has(index)) {
      return { status: false, data: `Duplicate email or index at record ${i + 1}.` } as const;
    }
    emails.add(row.email);
    indices.add(index);
  }
  return { status: true, data: result.data } as const;
}

export default async function registerValidator(
  headers: Headers,
  input: unknown,
  search: URLSearchParams,
) {
  const auth = await userPermissionCheck(bearerToken(headers), ["TEACHER"], ["ADMIN"]);
  if (!auth.status) return auth;
  const type = z.nativeEnum(UserType).safeParse(search.get("userRegisterType"));
  if (!type.success) return { status: false, data: "Invalid account type" } as const;
  return parseBatch(type.data, input);
}
