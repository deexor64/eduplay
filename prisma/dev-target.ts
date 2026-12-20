export class SetupError extends Error {}

// Require independent confirmation of the target before any remote writes.
export function developmentTarget(env: Record<string, string | undefined>, project: string) {
  if (
    project === "local" &&
    env.NODE_ENV !== "production" &&
    env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:57321" &&
    env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  ) {
    const local = URL.parse(env.DATABASE_URL ?? "");
    if (
      local?.protocol === "postgresql:" &&
      local.host === "127.0.0.1:57322" &&
      local.pathname === "/postgres" &&
      local.search === "?schema=eduplay_dev"
    ) {
      return { url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.SUPABASE_SECRET_KEY };
    }
  }
  if (env.NODE_ENV === "production" || !/^[a-z]{20}$/.test(project)) {
    throw new SetupError("Supply the development project reference with --project=<ref>.");
  }
  const url = `https://${project}.supabase.co`;
  if (env.NEXT_PUBLIC_SUPABASE_URL !== url || !env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")) {
    throw new SetupError("Check the development project URL and server-only secret key.");
  }

  const db = URL.parse(env.DATABASE_URL ?? "");
  if (
    !db ||
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    (db.port && db.port !== "5432") ||
    db.pathname !== "/postgres" ||
    db.searchParams.get("schema") !== "eduplay_dev" ||
    db.searchParams.getAll("schema").length !== 1
  ) {
    throw new SetupError("Use PostgreSQL on port 5432 with schema=eduplay_dev.");
  }
  const direct = db.hostname === `db.${project}.supabase.co`;
  const pooler =
    db.hostname.endsWith(".pooler.supabase.com") && db.username.endsWith(`.${project}`);
  if (!direct && !pooler) throw new SetupError("Database and Supabase project do not match.");
  return { url, key: env.SUPABASE_SECRET_KEY };
}
