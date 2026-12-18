import "server-only";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PeriodInput, SubjectInput } from "@/lib/validation/academic";

// Data access for semesters and subjects. Every function resolves the
// signed-in user itself; row-level security enforces ownership in the
// database, and the explicit owner filters keep queries index-friendly.

export type Period = {
  id: string;
  name: string;
  startsOn: string | null;
  endsOn: string | null;
};

export type Subject = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  periodId: string | null;
  archivedAt: string | null;
};

export class DataError extends Error {}

type DbError = { code?: string; message: string } | null;

/** Logs the database error code (never row details) and throws a safe message. */
function fail(message: string, error: DbError): never {
  console.error("[data/academic]", message, {
    code: error?.code,
    reason: error?.message ?? "no matching row",
  });
  throw new DataError(message);
}

export async function listPeriods(): Promise<Period[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("academic_periods")
    .select("id, name, starts_on, ends_on")
    .eq("owner_id", user.id)
    .is("archived_at", null)
    .order("starts_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) fail("Could not load your semesters.", error);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
  }));
}

export async function listSubjects(): Promise<Subject[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subjects")
    .select("id, name, code, description, period_id, archived_at")
    .eq("owner_id", user.id)
    .order("name");
  if (error) fail("Could not load your subjects.", error);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    periodId: row.period_id,
    archivedAt: row.archived_at,
  }));
}

export async function createPeriod(input: PeriodInput): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("academic_periods").insert({
    owner_id: user.id,
    name: input.name,
    starts_on: input.startsOn ?? null,
    ends_on: input.endsOn ?? null,
  });
  if (error) fail("Could not create the semester.", error);
}

export async function updatePeriod(
  id: string,
  input: PeriodInput,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("academic_periods")
    .update(
      {
        name: input.name,
        starts_on: input.startsOn ?? null,
        ends_on: input.endsOn ?? null,
      },
      { count: "exact" },
    )
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error || count === 0) fail("Could not update the semester.", error);
}

/** Deleting a semester keeps its subjects; they become unassigned. */
export async function deletePeriod(id: string): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("academic_periods")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error || count === 0) fail("Could not delete the semester.", error);
}

export async function createSubject(input: SubjectInput): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("subjects").insert({
    owner_id: user.id,
    name: input.name,
    code: input.code ?? null,
    description: input.description ?? null,
    period_id: input.periodId,
  });
  if (error) fail("Could not create the subject.", error);
}

export async function updateSubject(
  id: string,
  input: SubjectInput,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("subjects")
    .update(
      {
        name: input.name,
        code: input.code ?? null,
        description: input.description ?? null,
        period_id: input.periodId,
      },
      { count: "exact" },
    )
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error || count === 0) fail("Could not update the subject.", error);
}

export async function setSubjectArchived(
  id: string,
  archived: boolean,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("subjects")
    .update(
      { archived_at: archived ? new Date().toISOString() : null },
      { count: "exact" },
    )
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error || count === 0) fail("Could not update the subject.", error);
}

export async function deleteSubject(id: string): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("subjects")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error || count === 0) fail("Could not delete the subject.", error);
}
