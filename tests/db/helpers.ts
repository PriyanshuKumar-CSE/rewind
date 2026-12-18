import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../../src/lib/supabase/database.types";

export type Client = SupabaseClient<Database>;
export type TestUser = { client: Client; id: string };

/** A client with no session (an anonymous visitor). */
export function newClient(): Client {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase env vars missing; see .env.example");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Signs up a fresh user and returns a client acting as them. */
export async function signedInUser(): Promise<TestUser> {
  const client = newClient();
  const email = `test-${crypto.randomUUID()}@example.test`;
  const { data, error } = await client.auth.signUp({
    email,
    password: "test-password-123",
  });
  if (error || !data.user || !data.session) {
    throw new Error(`Sign-up failed: ${error?.message ?? "no session"}`);
  }
  return { client, id: data.user.id };
}
