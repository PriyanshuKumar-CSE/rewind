// Ownership isolation tests against a real local Supabase database.
// Run with `npm run test:db` after `npm run db:start`.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

import type { Database } from "../../src/lib/supabase/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

type Client = SupabaseClient<Database>;

function newClient(): Client {
  if (!url || !key)
    throw new Error("Supabase env vars missing; see .env.example");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signedInUser(): Promise<{ client: Client; id: string }> {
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

describe("row-level security: semesters and subjects", () => {
  let alice: { client: Client; id: string };
  let bob: { client: Client; id: string };
  let alicePeriodId: string;
  let aliceSubjectId: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);

    const period = await alice.client
      .from("academic_periods")
      .insert({ name: "Semester 5" })
      .select("id")
      .single();
    expect(period.error).toBeNull();
    alicePeriodId = period.data!.id;

    const subject = await alice.client
      .from("subjects")
      .insert({ name: "Database Systems", period_id: alicePeriodId })
      .select("id, owner_id")
      .single();
    expect(subject.error).toBeNull();
    aliceSubjectId = subject.data!.id;
    expect(subject.data!.owner_id).toBe(alice.id);
  });

  it("lets the owner read their own rows", async () => {
    const { data } = await alice.client.from("subjects").select("id");
    expect(data?.map((row) => row.id)).toContain(aliceSubjectId);
  });

  it("hides other users' rows", async () => {
    const subjects = await bob.client.from("subjects").select("id");
    const periods = await bob.client.from("academic_periods").select("id");
    expect(subjects.data).toEqual([]);
    expect(periods.data).toEqual([]);
  });

  it("blocks anonymous access", async () => {
    const { data, error } = await newClient().from("subjects").select("id");
    expect(data ?? []).toEqual([]);
    expect(error).not.toBeNull();
  });

  it("does not let another user update or delete rows", async () => {
    const update = await bob.client
      .from("subjects")
      .update({ name: "Hijacked" }, { count: "exact" })
      .eq("id", aliceSubjectId);
    expect(update.count).toBe(0);

    const remove = await bob.client
      .from("subjects")
      .delete({ count: "exact" })
      .eq("id", aliceSubjectId);
    expect(remove.count).toBe(0);

    const { data } = await alice.client
      .from("subjects")
      .select("name")
      .eq("id", aliceSubjectId)
      .single();
    expect(data?.name).toBe("Database Systems");
  });

  it("does not let a user create rows owned by someone else", async () => {
    const { error } = await bob.client
      .from("subjects")
      .insert({ name: "Planted", owner_id: alice.id });
    expect(error).not.toBeNull();
  });

  it("does not let a user attach a subject to someone else's semester", async () => {
    const { error } = await bob.client
      .from("subjects")
      .insert({ name: "Sneaky", period_id: alicePeriodId });
    expect(error).not.toBeNull();
  });

  it("does not let an owner hand a row to another user", async () => {
    const { error } = await alice.client
      .from("subjects")
      .update({ owner_id: bob.id })
      .eq("id", aliceSubjectId);
    expect(error).not.toBeNull();
  });

  it("keeps subjects when their semester is deleted", async () => {
    const extra = await alice.client
      .from("academic_periods")
      .insert({ name: "Temporary" })
      .select("id")
      .single();
    const subject = await alice.client
      .from("subjects")
      .insert({ name: "Survivor", period_id: extra.data!.id })
      .select("id")
      .single();

    const removed = await alice.client
      .from("academic_periods")
      .delete({ count: "exact" })
      .eq("id", extra.data!.id);
    expect(removed.count).toBe(1);

    const { data } = await alice.client
      .from("subjects")
      .select("period_id")
      .eq("id", subject.data!.id)
      .single();
    expect(data).toEqual({ period_id: null });
  });

  it("rejects invalid data at the database layer", async () => {
    const blank = await alice.client.from("subjects").insert({ name: "   " });
    expect(blank.error).not.toBeNull();

    const backwards = await alice.client.from("academic_periods").insert({
      name: "Backwards",
      starts_on: "2026-08-01",
      ends_on: "2026-07-01",
    });
    expect(backwards.error).not.toBeNull();
  });
});
