// Turns a pasted or extracted syllabus into units and topics, and converts
// between that structure and the editable outline the student reviews:
//
//   # Unit 1: Introduction
//   Purpose of database systems
//   Views of data
//
// Parsing is deterministic and forgiving; the student always reviews the
// result before it is saved.

export const MAX_UNITS = 50;
export const MAX_TOPICS_PER_UNIT = 200;
export const MAX_UNIT_TITLE = 200;
export const MAX_TOPIC_TITLE = 300;

export type SyllabusUnit = { title: string; topics: string[] };

const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };

function romanToNumber(roman: string): number | null {
  let total = 0;
  const s = roman.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    const value = ROMAN[s[i]];
    const next = ROMAN[s[i + 1]] ?? 0;
    if (!value) return null;
    total += value < next ? -value : value;
  }
  return total > 0 && total <= 50 ? total : null;
}

const UNIT_HEADING =
  /^\s*(unit|module|chapter|part)\s*[-–—:.]?\s*(\d{1,2}|[ivxlc]{1,6})\b\s*[-–—:.)]*\s*(.*)$/i;

/** Sections after the units that are not part of the syllabus content. */
const END_OF_UNITS =
  /^\s*(text\s*books?|reference(s| books?)?|suggested readings?|course outcomes?|outcomes?|total\s*[:-]?\s*\d+|list of (experiments|practicals))\b/i;

/** "9", "(8 hours)", "8 Hrs", "L: 9", "9 Periods" at the end of a heading. */
const TRAILING_HOURS =
  /\s*[([]?\s*(?:l\s*[:-]?\s*)?\d{1,2}\s*(?:hours?|hrs?|periods?|lectures?|l)?\s*[)\]]?\s*$/i;

/** Separators between topics written on one line. */
const TOPIC_SEPARATORS = /\s+[–—-]\s+|\s*[;•·▪●]\s*|(?<=[a-z)])\.\s+(?=[A-Z])/;

const SMALL_WORDS = new Set([
  "and",
  "or",
  "of",
  "the",
  "in",
  "to",
  "for",
  "a",
  "an",
  "on",
  "with",
]);

/**
 * Shouting headings ("RELATIONAL DATABASES", "INTRODUCTION") are worth
 * softening; acronyms ("BCNF", "ACID") are not.
 */
function isShouting(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters.length < 4 || letters !== letters.toUpperCase()) return false;
  return /\s/.test(text.trim()) || letters.length > 6;
}

/** Title case that keeps short words such as "SQL" or "ER" in capitals. */
function titleCase(text: string): string {
  return text
    .split(" ")
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      if (word.replace(/[^\p{L}]/gu, "").length <= 3) return word;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function tidy(text: string, max: number): string {
  let clean = text
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—*•·▪●>]+/, "")
    .replace(/^(\(?[0-9a-z]{1,2}[.)]|\d+(\.\d+)+)\s+/i, "")
    .replace(/[\s.,;:–—-]+$/, "")
    .trim();
  if (isShouting(clean)) clean = titleCase(clean);
  return clean.slice(0, max).trim();
}

function hasSignal(text: string): boolean {
  return text.replace(/[^\p{L}]/gu, "").length >= 2;
}

function splitTopics(body: string): string[] {
  const lines = body.split(/\n+/);
  let pieces = lines.flatMap((line) => line.split(TOPIC_SEPARATORS));
  // A single long run with only commas ("Keys, Joins, Views, ...").
  if (pieces.length === 1 && pieces[0].length > 120) {
    pieces = pieces[0].split(/\s*,\s*/);
  }
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const piece of pieces) {
    const topic = tidy(piece, MAX_TOPIC_TITLE);
    const key = topic.toLowerCase();
    if (!hasSignal(topic) || seen.has(key)) continue;
    seen.add(key);
    topics.push(topic);
  }
  return topics.slice(0, MAX_TOPICS_PER_UNIT);
}

function unitTitle(
  number: number,
  rest: string,
): { title: string; inline: string } {
  // "Introduction: Purpose of DBMS – Views of data" → name + inline topics.
  const [, name = "", inline = ""] =
    /^(.*?)(?:\s*[:]\s+|\s+[–—-]\s+|$)(.*)$/.exec(rest.trim()) ?? [];
  const cleanName = tidy(name.replace(TRAILING_HOURS, ""), MAX_UNIT_TITLE - 10);
  return {
    title: hasSignal(cleanName)
      ? `Unit ${number}: ${cleanName}`
      : `Unit ${number}`,
    inline,
  };
}

/** Drafts units and topics from raw syllabus text. */
export function parseSyllabus(raw: string): SyllabusUnit[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const units: { title: string; body: string[] }[] = [];

  for (const line of lines) {
    const heading = UNIT_HEADING.exec(line);
    if (heading) {
      const [, , numeral, rest] = heading;
      const number = /^\d+$/.test(numeral)
        ? Number(numeral)
        : (romanToNumber(numeral) ?? units.length + 1);
      const { title, inline } = unitTitle(number, rest);
      units.push({ title, body: inline ? [inline] : [] });
      continue;
    }
    if (units.length > 0 && END_OF_UNITS.test(line)) break;
    units.at(-1)?.body.push(line);
  }

  if (units.length === 0) {
    const topics = splitTopics(raw);
    return topics.length ? [{ title: "Topics", topics }] : [];
  }

  return units.slice(0, MAX_UNITS).map((unit) => ({
    title: unit.title,
    topics: splitTopics(unit.body.join("\n")),
  }));
}

/** The editable outline for a syllabus. */
export function toOutline(units: SyllabusUnit[]): string {
  return units
    .map((unit) => [`# ${unit.title}`, ...unit.topics].join("\n"))
    .join("\n\n");
}

export type OutlineResult =
  { ok: true; units: SyllabusUnit[] } | { ok: false; error: string };

/** Reads the outline back, enforcing the limits the database applies. */
export function parseOutline(outline: string): OutlineResult {
  const units: SyllabusUnit[] = [];
  for (const rawLine of outline.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      const title = line.replace(/^#+\s*/, "").trim();
      if (!title)
        return { ok: false, error: "A unit line needs a title after #." };
      if (title.length > MAX_UNIT_TITLE) {
        return {
          ok: false,
          error: `Unit titles must be ${MAX_UNIT_TITLE} characters or fewer.`,
        };
      }
      units.push({ title, topics: [] });
      continue;
    }
    const unit = units.at(-1);
    if (!unit) {
      return {
        ok: false,
        error: "Start with a unit line, like “# Unit 1: Introduction”.",
      };
    }
    if (line.length > MAX_TOPIC_TITLE) {
      return {
        ok: false,
        error: `Topics must be ${MAX_TOPIC_TITLE} characters or fewer.`,
      };
    }
    unit.topics.push(line);
  }
  if (units.length === 0) {
    return { ok: false, error: "Add at least one unit." };
  }
  if (units.length > MAX_UNITS) {
    return {
      ok: false,
      error: `A syllabus can have at most ${MAX_UNITS} units.`,
    };
  }
  if (units.some((unit) => unit.topics.length > MAX_TOPICS_PER_UNIT)) {
    return {
      ok: false,
      error: `A unit can have at most ${MAX_TOPICS_PER_UNIT} topics.`,
    };
  }
  return { ok: true, units };
}
