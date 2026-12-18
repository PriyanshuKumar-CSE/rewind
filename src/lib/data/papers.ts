import "server-only";

import { requireUser } from "@/lib/auth";
import { DataError, type DbError, fail as failIn } from "@/lib/data/errors";
import {
  type AnalyticsPaper,
  type AnalyticsQuestion,
  analysePapers,
  type PaperAnalytics,
} from "@/lib/papers/analytics";
import { MODEL_VERSION } from "@/lib/search/embedding-model";
import { createClient } from "@/lib/supabase/server";
import type { ReviewedPaper } from "@/lib/validation/papers";

// Reviewed past papers: their questions, the syllabus topic each question
// is matched to, and the per-topic evidence shown on the subject page.

function fail(message: string, error: DbError): never {
  failIn("papers", message, error);
}

export type SavedQuestion = AnalyticsQuestion & {
  section: string | null;
  /** False until the question has been embedded in the browser. */
  embedded: boolean;
  /** Topics the question is matched to; manual when the student chose them. */
  topics: { id: string; manual: boolean }[];
};

export type ExamPaper = {
  year: number | null;
  session: string | null;
  questions: SavedQuestion[];
};

export type TopicOption = { id: string; title: string; unitTitle: string };

const QUESTION_COLUMNS =
  "id, resource_id, position, label, section, page_number, text, marks, embedding_model";

type QuestionRow = {
  id: string;
  resource_id: string;
  label: string;
  section: string | null;
  page_number: number | null;
  text: string;
  marks: number | null;
  embedding_model: string | null;
};

function toQuestion(row: QuestionRow): Omit<SavedQuestion, "topics"> {
  return {
    id: row.id,
    resourceId: row.resource_id,
    label: row.label,
    section: row.section,
    pageNumber: row.page_number,
    text: row.text,
    marks: row.marks,
    embedded: row.embedding_model === MODEL_VERSION,
  };
}

async function topicMatches(subjectId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("question_topic_matches", {
    target_subject: subjectId,
  });
  if (error) fail("Could not match questions to topics.", error);
  return data.map((row) => ({
    questionId: row.question_id,
    topicId: row.topic_id,
    manual: row.manual,
  }));
}

/** The reviewed questions of a past paper, or null if it hasn't been reviewed. */
export async function getExamPaper(
  resourceId: string,
  subjectId: string | null,
): Promise<ExamPaper | null> {
  const user = await requireUser();
  const supabase = await createClient();
  const [paper, questions, matches] = await Promise.all([
    supabase
      .from("exam_papers")
      .select("exam_year, exam_session")
      .eq("owner_id", user.id)
      .eq("resource_id", resourceId)
      .maybeSingle(),
    supabase
      .from("exam_questions")
      .select(QUESTION_COLUMNS)
      .eq("owner_id", user.id)
      .eq("resource_id", resourceId)
      .order("position"),
    subjectId ? topicMatches(subjectId) : Promise.resolve([]),
  ]);
  if (paper.error) fail("Could not load this paper's questions.", paper.error);
  if (questions.error)
    fail("Could not load this paper's questions.", questions.error);
  if (!paper.data) return null;

  return {
    year: paper.data.exam_year,
    session: paper.data.exam_session,
    questions: questions.data.map((row) => ({
      ...toQuestion(row),
      topics: matches
        .filter((m) => m.questionId === row.id)
        .map((m) => ({ id: m.topicId, manual: m.manual })),
    })),
  };
}

export async function saveExamPaper(
  resourceId: string,
  paper: ReviewedPaper,
): Promise<void> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_exam_paper", {
    target_resource: resourceId,
    // The function accepts nulls for details the paper doesn't state.
    paper_year: paper.year as number,
    paper_session: paper.session as string,
    questions: paper.questions.map((q) => ({
      label: q.label,
      section: q.section,
      page_number: q.pageNumber,
      text: q.text,
      marks: q.marks,
    })),
  });
  if (error?.code === "P0002") {
    throw new DataError(
      "This file is no longer marked as a past paper. Change its type in the library first.",
    );
  }
  if (error) fail("Could not save the questions. Try again.", error);
}

/**
 * Sets the topic a question belongs to, replacing the automatic match;
 * null goes back to the automatic match.
 */
export async function setQuestionTopic(
  questionId: string,
  topicId: string | null,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const cleared = await supabase
    .from("exam_question_topics")
    .delete()
    .eq("owner_id", user.id)
    .eq("question_id", questionId);
  if (cleared.error) fail("Could not change the topic.", cleared.error);
  if (!topicId) return;
  const { error } = await supabase
    .from("exam_question_topics")
    .insert({ question_id: questionId, topic_id: topicId });
  // A foreign key error means the question or topic is gone or not theirs.
  if (error?.code === "23503")
    throw new DataError("That question or topic no longer exists.");
  if (error) fail("Could not change the topic.", error);
}

/** A subject's syllabus topics in syllabus order, for choosing a topic. */
export async function listTopicOptions(
  subjectId: string,
): Promise<TopicOption[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("syllabus_units")
    .select("title, position, syllabus_topics(id, title, position)")
    .eq("owner_id", user.id)
    .eq("subject_id", subjectId)
    .order("position");
  if (error) fail("Could not load the syllabus topics.", error);
  return data.flatMap((unit) =>
    [...unit.syllabus_topics]
      .sort((a, b) => a.position - b.position)
      .map((topic) => ({
        id: topic.id,
        title: topic.title,
        unitTitle: unit.title,
      })),
  );
}

export type SubjectPaper = AnalyticsPaper & {
  status: string;
  reviewed: boolean;
  questionCount: number;
};

export type SubjectPapers = {
  papers: SubjectPaper[];
  analytics: PaperAnalytics;
  /** Questions still waiting to be embedded before they can be matched. */
  pendingQuestions: number;
};

/** A subject's past papers and the per-topic evidence from reviewed ones. */
export async function getSubjectPapers(
  subjectId: string,
): Promise<SubjectPapers> {
  const user = await requireUser();
  const supabase = await createClient();
  const [resources, matches, pairs] = await Promise.all([
    supabase
      .from("resources")
      .select(
        `id, title, status, created_at,
         exam_papers(exam_year, exam_session, exam_questions(${QUESTION_COLUMNS}))`,
      )
      .eq("owner_id", user.id)
      .eq("subject_id", subjectId)
      .eq("kind", "pyq")
      .is("archived_at", null)
      .order("created_at"),
    topicMatches(subjectId),
    supabase.rpc("similar_question_pairs", { target_subject: subjectId }),
  ]);
  if (resources.error)
    fail("Could not load this subject's past papers.", resources.error);
  if (pairs.error) fail("Could not compare questions.", pairs.error);

  const papers: SubjectPaper[] = [];
  const questions: AnalyticsQuestion[] = [];
  let pendingQuestions = 0;
  for (const resource of resources.data) {
    const paper = resource.exam_papers;
    const rows = paper?.exam_questions ?? [];
    papers.push({
      resourceId: resource.id,
      title: resource.title,
      status: resource.status,
      year: paper?.exam_year ?? null,
      session: paper?.exam_session ?? null,
      reviewed: paper !== null,
      questionCount: rows.length,
    });
    for (const row of rows) {
      const question = toQuestion(row);
      if (!question.embedded) pendingQuestions += 1;
      questions.push(question);
    }
  }

  return {
    papers,
    pendingQuestions,
    analytics: analysePapers({
      papers: papers.filter((p) => p.reviewed),
      questions,
      matches,
      pairs: pairs.data.map((pair) => ({
        questionA: pair.question_a,
        questionB: pair.question_b,
        similarity: pair.similarity,
      })),
    }),
  };
}
