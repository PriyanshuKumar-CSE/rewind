// Per-topic evidence from a subject's reviewed past papers: how often and how
// recently each syllabus topic was asked, for how many marks, and a study
// priority that summarises those three. The priority describes past papers;
// it is never presented as a prediction, and it is withheld until enough
// papers have been reviewed for it to mean anything.

import { isLikelyRepeat } from "./repeats";

export const MIN_PAPERS_FOR_PRIORITY = 3;
/** Recency looks at this many of the most recent dated papers. */
export const RECENT_WINDOW = 3;
export const PRIORITY_WEIGHTS = { frequency: 0.5, recency: 0.3, marks: 0.2 };

export type AnalyticsPaper = {
  resourceId: string;
  title: string;
  year: number | null;
  session: string | null;
};

export type AnalyticsQuestion = {
  id: string;
  resourceId: string;
  label: string;
  text: string;
  marks: number | null;
  pageNumber: number | null;
};

export type QuestionTopicMatch = {
  questionId: string;
  topicId: string;
  manual: boolean;
};

export type QuestionPair = {
  questionA: string;
  questionB: string;
  similarity: number;
};

export type AskedQuestion = AnalyticsQuestion & { paper: AnalyticsPaper };

export type Priority = {
  /** 0 to 1: the weighted mean of the factors that could be measured. */
  score: number;
  /** Share of reviewed papers that asked the topic. */
  frequency: number;
  /** Share of the most recent dated papers that asked it, if any are dated. */
  recency: number | null;
  /** Known marks relative to the most-examined topic, if any marks are known. */
  marks: number | null;
};

export type TopicEvidence = {
  topicId: string;
  /** Newest paper first. */
  questions: AskedQuestion[];
  paperCount: number;
  /** Distinct years asked, newest first. */
  years: number[];
  /** Sum of the marks printed on the paper; questions without marks add nothing. */
  knownMarks: number;
  recentHits: number;
  recentWindow: number;
  /** Pairs of this topic's questions that look like the same question asked again. */
  repeats: [AskedQuestion, AskedQuestion][];
  priority: Priority | null;
};

export type PaperAnalytics = {
  paperCount: number;
  questionCount: number;
  /** Questions that matched no topic, automatically or by hand. */
  unmatchedCount: number;
  enoughEvidence: boolean;
  /** Topics asked at least once, highest priority (or most asked) first. */
  topics: TopicEvidence[];
};

/** Newest first; undated papers last. Session order within a year is unknown. */
export function comparePapers(a: AnalyticsPaper, b: AnalyticsPaper): number {
  return (
    (b.year ?? -Infinity) - (a.year ?? -Infinity) ||
    a.title.localeCompare(b.title)
  );
}

export function analysePapers(input: {
  papers: AnalyticsPaper[];
  questions: AnalyticsQuestion[];
  matches: QuestionTopicMatch[];
  pairs: QuestionPair[];
}): PaperAnalytics {
  const paperById = new Map(input.papers.map((p) => [p.resourceId, p]));
  const questions = input.questions.filter((q) => paperById.has(q.resourceId));
  const papers = input.papers.filter((p) =>
    questions.some((q) => q.resourceId === p.resourceId),
  );
  const questionById = new Map(
    questions.map((q) => [q.id, { ...q, paper: paperById.get(q.resourceId)! }]),
  );

  const recentPapers = papers
    .filter((p) => p.year !== null)
    .sort(comparePapers)
    .slice(0, RECENT_WINDOW)
    .map((p) => p.resourceId);

  const byTopic = new Map<string, AskedQuestion[]>();
  const matched = new Set<string>();
  for (const match of input.matches) {
    const question = questionById.get(match.questionId);
    if (!question) continue;
    matched.add(question.id);
    const list = byTopic.get(match.topicId) ?? [];
    if (!list.some((q) => q.id === question.id)) list.push(question);
    byTopic.set(match.topicId, list);
  }

  const topicsOf = new Map<string, Set<string>>();
  for (const match of input.matches) {
    const set = topicsOf.get(match.questionId) ?? new Set<string>();
    set.add(match.topicId);
    topicsOf.set(match.questionId, set);
  }

  const topics: TopicEvidence[] = [...byTopic].map(([topicId, asked]) => {
    asked.sort(
      (a, b) =>
        comparePapers(a.paper, b.paper) ||
        a.label.localeCompare(b.label, undefined, { numeric: true }),
    );
    const paperIds = new Set(asked.map((q) => q.resourceId));
    const years = [
      ...new Set(
        asked.flatMap((q) => (q.paper.year === null ? [] : [q.paper.year])),
      ),
    ].sort((a, b) => b - a);
    const repeats: [AskedQuestion, AskedQuestion][] = [];
    for (const pair of input.pairs) {
      const a = questionById.get(pair.questionA);
      const b = questionById.get(pair.questionB);
      if (!a || !b) continue;
      if (
        !topicsOf.get(a.id)?.has(topicId) ||
        !topicsOf.get(b.id)?.has(topicId)
      )
        continue;
      if (!isLikelyRepeat(pair.similarity, a.text, b.text)) continue;
      repeats.push(comparePapers(a.paper, b.paper) <= 0 ? [a, b] : [b, a]);
    }
    return {
      topicId,
      questions: asked,
      paperCount: paperIds.size,
      years,
      knownMarks: asked.reduce((sum, q) => sum + (q.marks ?? 0), 0),
      recentHits: recentPapers.filter((id) => paperIds.has(id)).length,
      recentWindow: recentPapers.length,
      repeats,
      priority: null,
    };
  });

  const enoughEvidence = papers.length >= MIN_PAPERS_FOR_PRIORITY;
  if (enoughEvidence) {
    const maxMarks = Math.max(0, ...topics.map((t) => t.knownMarks));
    for (const topic of topics) {
      const factors = {
        frequency: topic.paperCount / papers.length,
        recency:
          topic.recentWindow > 0 ? topic.recentHits / topic.recentWindow : null,
        marks: maxMarks > 0 ? topic.knownMarks / maxMarks : null,
      };
      let weighted = 0;
      let weights = 0;
      for (const key of ["frequency", "recency", "marks"] as const) {
        const value = factors[key];
        if (value === null) continue;
        weighted += PRIORITY_WEIGHTS[key] * value;
        weights += PRIORITY_WEIGHTS[key];
      }
      topic.priority = { score: weighted / weights, ...factors };
    }
  }

  topics.sort(
    (a, b) =>
      (b.priority?.score ?? 0) - (a.priority?.score ?? 0) ||
      b.paperCount - a.paperCount ||
      b.knownMarks - a.knownMarks ||
      a.topicId.localeCompare(b.topicId),
  );

  return {
    paperCount: papers.length,
    questionCount: questions.length,
    unmatchedCount: questions.filter((q) => !matched.has(q.id)).length,
    enoughEvidence,
    topics,
  };
}
