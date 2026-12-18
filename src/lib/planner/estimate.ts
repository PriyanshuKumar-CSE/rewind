// Approximate study time per topic (PROJECT.md 3.11). Estimates are ranges
// built from a few visible signals, and the student can always replace them.
// Material length is one signal among several, never the measure of
// difficulty.

export type Familiarity = "new" | "some" | "confident";
export type TopicStatus = "not_started" | "learning" | "done";

export const BASE_MINUTES = 45;
export const MINUTES_PER_PAGE = 6;
export const MAX_MATERIAL_MINUTES = 60;
/** Extra time for topics that past papers ask about most (priority 1). */
export const MAX_PRIORITY_MINUTES = 30;
export const FAMILIARITY_FACTOR: Record<Familiarity, number> = {
  new: 1.5,
  some: 1,
  confident: 0.5,
};
export const FAMILIARITY_LABELS: Record<Familiarity, string> = {
  new: "New to me",
  some: "Know some",
  confident: "Confident",
};
/** Remaining time for a topic in progress is never shown below this. */

export type EstimateInput = {
  /** Pages of the subject's files that cover the topic. */
  pages: number;
  familiarity: Familiarity | null;
  /** Study priority from past papers, 0 to 1, when there is enough evidence. */
  priority: number | null;
  /** The student's own estimate, which wins. */
  override: number | null;
};

export type Estimate = {
  minutes: number;
  low: number;
  high: number;
  source: "yours" | "estimated";
  /** Plain-language parts of the estimate, for "how was this worked out". */
  reasons: string[];
};

const roundTo5 = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

export function estimateTopic(input: EstimateInput): Estimate {
  if (input.override !== null) {
    const minutes = roundTo5(input.override);
    return {
      minutes,
      low: minutes,
      high: minutes,
      source: "yours",
      reasons: ["Your own estimate"],
    };
  }

  const reasons = [`${BASE_MINUTES} min to learn a topic`];
  let minutes = BASE_MINUTES;

  const material = Math.min(
    input.pages * MINUTES_PER_PAGE,
    MAX_MATERIAL_MINUTES,
  );
  if (material > 0) {
    minutes += material;
    reasons.push(
      `+${material} min for ${input.pages} ${input.pages === 1 ? "page" : "pages"} of your material`,
    );
  }

  if (input.priority !== null && input.priority > 0) {
    const extra = roundTo5(input.priority * MAX_PRIORITY_MINUTES);
    minutes += extra;
    reasons.push(`+${extra} min of practice, as past papers ask it often`);
  }

  if (input.familiarity) {
    const factor = FAMILIARITY_FACTOR[input.familiarity];
    minutes *= factor;
    if (factor !== 1) {
      reasons.push(
        `×${factor} because you marked it “${FAMILIARITY_LABELS[input.familiarity].toLowerCase()}”`,
      );
    }
  }

  minutes = roundTo5(minutes);
  return {
    minutes,
    low: roundTo5(minutes * 0.75),
    high: roundTo5(minutes * 1.25),
    source: "estimated",
    reasons,
  };
}

/**
 * Time still needed: none when done or when the estimate has been studied
 * (the student is then asked to mark it done), otherwise what's left.
 */
export function remainingMinutes(
  estimate: number,
  status: TopicStatus,
  studiedMinutes: number,
): number {
  if (status === "done") return 0;
  return Math.max(0, Math.round((estimate - studiedMinutes) / 5) * 5);
}
