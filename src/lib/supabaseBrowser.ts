"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;
export function browserAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Sign-in is unavailable");
  client ??= createClient(url, key);
  return client.auth;
}

export async function accessToken() {
  const { data, error } = await browserAuth().getSession();
  if (error || !data.session) throw new Error("Please sign in");
  return data.session.access_token;
}

export async function changePassword(email: string, current: string, password: string) {
  const auth = browserAuth();
  if (!current) throw new Error("Current password required");
  const verified = await auth.signInWithPassword({ email, password: current });
  if (verified.error) throw new Error("Password verification failed");
  const update = await auth.updateUser({ password });
  if (update.error) throw new Error("Password change failed");
}
