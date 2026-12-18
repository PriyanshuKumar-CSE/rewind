import "server-only";

import { requireUser } from "@/lib/auth";
import type { Subject } from "@/lib/data/academic";
import { DataError, type DbError, fail as failIn } from "@/lib/data/errors";
import { MODEL_VERSION } from "@/lib/search/embedding-model";
import { createClient } from "@/lib/supabase/server";
import type { Familiarity, TopicStatus } from "@/lib/planner/estimate";
import type { SyllabusUnit } from "@/lib/syllabus/parse";

// Syllabus units and topics, and which pages of a subject's files cover each
// topic (see the syllabus migration for how pages are assigned to topics).

export type TopicPage = {
  resourceId: string;
  resourceTitle: string;
  mimeType: string;
  pageNumber: number;
  similarity: number;
};

export type SyllabusTopic = {
  id: string;
  title: string;
  /** False until the topic has been embedded in the browser. */
  matched: boolean;
  status: TopicStatus;
  familiarity: Familiarity | null;
  /** The student's own time estimate in minutes, if they set one. */
  estimateMinutes: number | null;
  /** Pages covering the topic, best first. */
  pages: TopicPage[];
};

export type SyllabusUnitView = {
  id: string;
  title: string;
  topics: SyllabusTopic[];
};

function fail(message: string, error: DbError): never {
  failIn("syllabus", message, error);
}

export async function getSubject(id: string): Promise<Subject | null> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subjects")
    .select("id, name, code, description, period_id, archived_at, exam_date")
    .eq("owner_id", user.id)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("Could not load this subject.", error);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    code: data.code,
    description: data.description,
    periodId: data.period_id,
    archivedAt: data.archived_at,
    examDate: data.exam_date,
  };
}

export async function getSyllabus(
  subjectId: string,
): Promise<SyllabusUnitView[]> {
  const user = await requireUser();
  const supabase = await createClient();

  const [units, coverage, resources] = await Promise.all([
    supabase
      .from("syllabus_units")
      .select(
        "id, title, position, syllabus_topics(id, title, position, embedding_model, status, familiarity, estimate_minutes)",
      )
      .eq("owner_id", user.id)
      .eq("subject_id", subjectId)
      .order("position"),
    supabase.rpc("syllabus_coverage", { target_subject: subjectId }),
    supabase
      .from("resources")
      .select("id, title, mime_type")
      .eq("owner_id", user.id)
      .eq("subject_id", subjectId),
  ]);
  if (units.error) fail("Could not load the syllabus.", units.error);
  if (coverage.error) fail("Could not load topic coverage.", coverage.error);
  if (resources.error) fail("Could not load topic coverage.", resources.error);

  const resourceById = new Map(resources.data.map((r) => [r.id, r]));
  const pagesByTopic = new Map<string, TopicPage[]>();
  for (const row of coverage.data) {
    const resource = resourceById.get(row.resource_id);
    if (!resource) continue;
    const pages = pagesByTopic.get(row.topic_id) ?? [];
    pages.push({
      resourceId: row.resource_id,
      resourceTitle: resource.title,
      mimeType: resource.mime_type,
      pageNumber: row.page_number,
      similarity: row.similarity,
    });
    pagesByTopic.set(row.topic_id, pages);
  }

  return units.data.map((unit) => ({
    id: unit.id,
    title: unit.title,
    topics: [...unit.syllabus_topics]
      .sort((a, b) => a.position - b.position)
      .map((topic) => ({
        id: topic.id,
        title: topic.title,
        matched: topic.embedding_model === MODEL_VERSION,
        status: topic.status as TopicStatus,
        familiarity: topic.familiarity as Familiarity | null,
        estimateMinutes: topic.estimate_minutes,
        pages: (pagesByTopic.get(topic.id) ?? []).sort(
          (a, b) => b.similarity - a.similarity,
        ),
      })),
  }));
}

export async function saveSyllabus(
  subjectId: string,
  units: SyllabusUnit[],
): Promise<void> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_syllabus", {
    target_subject: subjectId,
    units,
  });
  if (error?.code === "P0002")
    throw new DataError("This subject no longer exists.");
  if (error)
    fail(
      "Could not save the syllabus. Check the outline and try again.",
      error,
    );
}

export type SyllabusSource = {
  id: string;
  title: string;
  subjectId: string | null;
};

/** Uploaded files marked as syllabi whose text has been extracted. */
export async function listSyllabusSources(): Promise<SyllabusSource[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resources")
    .select("id, title, subject_id")
    .eq("owner_id", user.id)
    .eq("kind", "syllabus")
    .eq("status", "ready")
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) fail("Could not load your syllabus files.", error);
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    subjectId: row.subject_id,
  }));
}

/** All extracted text of a resource, page by page. */
export async function getResourceText(resourceId: string): Promise<string> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resource_pages")
    .select("content")
    .eq("owner_id", user.id)
    .eq("resource_id", resourceId)
    .order("page_number");
  if (error) fail("Could not read that file.", error);
  return data.map((page) => page.content).join("\n");
}
