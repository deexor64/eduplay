import { test } from "node:test";
import assert from "node:assert/strict";
import { developmentTarget } from "../prisma/dev-target";

const ref = "abcdefghijklmnopqrst";
const env = {
  DATABASE_URL: `postgresql://postgres@db.${ref}.supabase.co:5432/postgres?schema=eduplay_dev`,
  NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
  SUPABASE_SECRET_KEY: "sb_secret_placeholder",
};

test("development setup accepts direct and session-pooler URLs for the selected project", () => {
  assert.equal(developmentTarget(env, ref).url, env.NEXT_PUBLIC_SUPABASE_URL);
  const pooled = env.DATABASE_URL.replace(
    `postgres@db.${ref}.supabase.co`,
    `postgres.${ref}@test.pooler.supabase.com`,
  );
  assert.equal(
    developmentTarget({ ...env, DATABASE_URL: pooled }, ref).url,
    env.NEXT_PUBLIC_SUPABASE_URL,
  );
});

test("development setup rejects unconfirmed, mismatched and production targets", () => {
  assert.throws(() => developmentTarget(env, ""));
  assert.throws(() => developmentTarget({ ...env, NODE_ENV: "production" }, ref));
  assert.throws(() =>
    developmentTarget({ ...env, NEXT_PUBLIC_SUPABASE_URL: "https://other.invalid" }, ref),
  );
  for (const change of [
    [ref, "other"],
    ["5432", "6543"],
    ["eduplay_dev", "public"],
    ["eduplay_dev", "eduplay_dev&schema=public"],
  ]) {
    const DATABASE_URL = env.DATABASE_URL.replace(change[0], change[1]);
    assert.throws(() => developmentTarget({ ...env, DATABASE_URL }, ref));
  }
});

test("local integration requires matching loopback services and the private schema", () => {
  const local = {
    ...env,
    DATABASE_URL: "postgresql://postgres@127.0.0.1:57322/postgres?schema=eduplay_dev",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:57321",
  };
  assert.equal(developmentTarget(local, "local").url, local.NEXT_PUBLIC_SUPABASE_URL);
  assert.throws(() => developmentTarget({ ...local, DATABASE_URL: env.DATABASE_URL }, "local"));
  assert.throws(() => developmentTarget({ ...local, NODE_ENV: "production" }, "local"));
});
