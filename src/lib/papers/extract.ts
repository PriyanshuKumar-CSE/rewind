// Finds the questions in a past paper's extracted text, along with the exam
// year and session when the paper states them plainly. Extraction is a
// first draft: the student reviews and corrects every question before it is
// saved, so anything uncertain is left empty rather than guessed.

export const MAX_QUESTIONS = 500;
export const MAX_LABEL = 20;
export const MAX_SECTION = 60;
export const MAX_QUESTION_TEXT = 5000;
export const MAX_SESSION = 60;
export const MAX_MARKS = 500;

export type DraftQuestion = {
  label: string;
  section: string | null;
  pageNumber: number | null;
  text: string;
  marks: number | null;
};

export type PaperDraft = {
  year: number | null;
  session: string | null;
  questions: DraftQuestion[];
};

type Page = { pageNumber: number; content: string };

// ---------------------------------------------------------------------------
// Year and session

const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const MONTH_NAMES: Record<string, string> = {
  jan: "January",
  feb: "February",
  mar: "March",
  apr: "April",
  may: "May",
  jun: "June",
  jul: "July",
  aug: "August",
  sep: "September",
  oct: "October",
  nov: "November",
  dec: "December",
};

/** "NOV/DEC 2023", "April - May 2019", "May 2022", "Dec. '21". */
const MONTH_SESSION = new RegExp(
  `\\b(${MONTHS})\\.?(?:\\s*(?:[/–—&-]|and)?\\s*(${MONTHS})\\.?)?[\\s,]*(?:['’](\\d{2})|((?:19|20)\\d{2}))\\b`,
  "i",
);
const SEASON_SESSION =
  /\b(winter|summer|spring|autumn|fall)\b(?:\s+(?:term|semester|session|exam(?:ination)?s?))?[\s,-]*((?:19|20)\d{2})?\b/i;
const YEAR = /\b(19[5-9]\d|20\d{2})\b/g;
/** Years that describe the curriculum rather than the sitting. */
const NOT_EXAM_YEAR =
  /\b(?:regulations?|reg\.?|scheme|syllabus|batch|r)\s*[-:]?\s*(19[5-9]\d|20\d{2})\b/gi;

function monthName(token: string): string {
  return MONTH_NAMES[token.slice(0, 3).toLowerCase()];
}

function fullYear(token: string): number {
  return token.length === 2 ? 2000 + Number(token) : Number(token);
}

function isPlausibleYear(year: number): boolean {
  return year >= 1950 && year <= 2100;
}

export function detectSession(sources: string[]): {
  year: number | null;
  session: string | null;
} {
  for (const source of sources) {
    const match = MONTH_SESSION.exec(source);
    if (!match) continue;
    const year = fullYear(match[3] ?? match[4]);
    if (!isPlausibleYear(year)) continue;
    const months = [match[1], match[2]].filter(Boolean).map(monthName);
    return { year, session: months.join("/") };
  }

  let season: string | null = null;
  for (const source of sources) {
    const match = SEASON_SESSION.exec(source);
    if (!match) continue;
    season = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
    if (match[2]) return { year: Number(match[2]), session: season };
    break;
  }

  // Otherwise trust a bare year only when the sources agree on one.
  const years = new Set<number>();
  for (const source of sources) {
    const cleaned = source.replace(NOT_EXAM_YEAR, " ");
    for (const match of cleaned.matchAll(YEAR)) years.add(Number(match[1]));
  }
  return { year: years.size === 1 ? [...years][0] : null, session: season };
}

// ---------------------------------------------------------------------------
// Questions

const SECTION_HEADING =
  /^\s*(part|section)\s*[-–—:.]?\s*([a-e]|i{1,3}|iv|v|\d)\b\s*[-–—:.)]*\s*(.*)$/i;
/** "Q1.", "Q.1", "Q 1)", "Question 3:", "Q1 (a)". */
const Q_PREFIXED =
  /^\s*(?:q(?:uestion)?\s*\.?\s*(?:no\.?)?\s*)(\d{1,3})\s*[.):–—-]?\s*(.*)$/i;
/** "1.", "11)", "12 (a)", "13 a)". */
const NUMBERED = /^\s*(\d{1,3})\s*(?:[.)](?!\d)|(?=\s*\(?[a-h]\)))\s*(.*)$/;
/** "(a)", "b)", "(ii)". */
const SUBPART = /^\s*\(?\s*([a-h]|i{1,3}|iv|vi{0,3}|ix|x)\s*\)\s*(.*)$/i;

const OR_LINE = /^\s*[([]?\s*or\s*[)\]]?\s*$/i;
const INSTRUCTION =
  /^\s*\(?\s*(?:answer|attempt|note\s*:|instructions?|all questions|any\s+(?:two|three|four|five|\d)|time\s*:|max(?:imum)?\.?\s*marks?|duration)\b/i;
/** "(10 × 2 = 20 Marks)", "5 x 13 = 65". */
const MARK_SCHEME = /^\s*[([]?\s*\d{1,2}\s*[x×*]\s*\d{1,3}\s*=\s*\d{1,3}/i;
const NOISE =
  /^\s*(?:page\s*\d+(?:\s*of\s*\d+)?|[-–—]?\s*\d{1,3}\s*[-–—]?|\*+|[-_=*]{3,}|(?:end of (?:the )?(?:question )?paper)|reg(?:ister)?\.?\s*no\.?.*|roll\s*no\.?.*|p\.?\s*t\.?\s*o\.?)\s*$/i;
/** Course-outcome and taxonomy tags printed beside questions: "CO2", "[BL3]", "K4". */
const OUTCOME_TAG =
  /\s*[([]?\s*(?:co|bl|k|l|lo|po)\s*[-:]?\s*\d{1,2}\s*[)\]]?/gi;
const TRAILING_MARKS = [
  /\s*[([]\s*(\d{1,3}(?:\.\d)?)\s*(?:m|marks?)?\s*[)\]]\s*$/i,
  /\s+(\d{1,3}(?:\.\d)?)\s*(?:m|marks?)\s*$/i,
];
const MARKS_ONLY_LINE =
  /^\s*[([]?\s*(\d{1,3}(?:\.\d)?)\s*(?:m|marks?)?\s*[)\]]?\s*$/i;

type Open = {
  label: string;
  pageNumber: number;
  lines: string[];
  marks: number | null;
};

function cleanText(lines: string[]): string {
  return lines
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUESTION_TEXT);
}

function parseMarks(token: string): number | null {
  const marks = Number(token);
  return marks > 0 && marks <= 100 ? marks : null;
}

/** Strips outcome tags and a trailing mark from the end of a line. */
function takeMarks(line: string): { rest: string; marks: number | null } {
  let rest = line;
  // Tags can sit on either side of the mark, so peel the end repeatedly.
  for (let i = 0; i < 4; i++) {
    const before = rest;
    rest = rest.replace(new RegExp(`(?:${OUTCOME_TAG.source})+\\s*$`, "i"), "");
    for (const pattern of TRAILING_MARKS) {
      const match = pattern.exec(rest);
      if (match && parseMarks(match[1]) !== null) {
        return {
          rest: rest
            .slice(0, match.index)
            .replace(new RegExp(`(?:${OUTCOME_TAG.source})+\\s*$`, "i"), ""),
          marks: parseMarks(match[1]),
        };
      }
    }
    if (rest === before) break;
  }
  return { rest, marks: null };
}

function isRoman(token: string, lastLetter: string | null): boolean {
  const lower = token.toLowerCase();
  if (!/^[ivx]+$/.test(lower)) return false;
  // "(i)" after "(h)" is the next letter, not a roman numeral.
  if (lower === "i" && lastLetter === "h") return false;
  if (lower === "v" && lastLetter === "u") return false;
  return lower !== "x" || lastLetter === null;
}

/** Every line is blank or an instruction ("Answer the following:"). */
function isBareStem(lines: string[]): boolean {
  return lines.every((line) => !line.trim() || INSTRUCTION.test(line));
}

export function extractQuestions(pages: Page[]): DraftQuestion[] {
  const questions: DraftQuestion[] = [];
  const state = {
    section: null as string | null,
    lastNumber: 0,
    sectionReset: true,
    open: null as Open | null,
    current: null as { number: number; letter: string | null } | null,
  };

  const close = () => {
    const open = state.open;
    state.open = null;
    // A stem that only introduces its parts carries no question of its own.
    if (!open || isBareStem(open.lines)) return;
    const { rest, marks } = takeMarks(cleanText(open.lines));
    const text = rest.replace(/[\s([–—-]+$/, "").trim();
    if (!text || questions.length >= MAX_QUESTIONS) return;
    questions.push({
      label: open.label.slice(0, MAX_LABEL),
      section: state.section,
      pageNumber: open.pageNumber,
      text,
      marks: marks ?? open.marks,
    });
  };

  const open = (label: string, pageNumber: number, text: string) => {
    close();
    state.open = { label, pageNumber, lines: [text], marks: null };
  };

  /** Opens "(a)", "(ii)" or "(a)(ii)" when the text starts with a part. */
  const openPart = (text: string, pageNumber: number): boolean => {
    const part = SUBPART.exec(text);
    const current = state.current;
    if (!part || !current) return false;
    const token = part[1].toLowerCase();
    const roman =
      isRoman(token, current.letter) &&
      (current.letter !== null || !/^[a-h]$/.test(token));
    if (roman) {
      const parent = current.letter ? `(${current.letter})` : "";
      open(`${current.number}${parent}(${token})`, pageNumber, part[2]);
      return true;
    }
    current.letter = token;
    // "(a) (i) Explain…" opens the roman part directly.
    const nested = SUBPART.exec(part[2]);
    if (nested && isRoman(nested[1].toLowerCase(), token)) {
      return openPart(part[2], pageNumber);
    }
    open(`${current.number}(${token})`, pageNumber, part[2]);
    return true;
  };

  for (const page of pages) {
    for (const raw of page.content.split("\n")) {
      const line = raw.trim();
      if (
        !line ||
        NOISE.test(line) ||
        OR_LINE.test(line) ||
        MARK_SCHEME.test(line)
      ) {
        continue;
      }

      const heading = SECTION_HEADING.exec(line);
      if (heading && line.length <= MAX_SECTION) {
        close();
        const name =
          heading[1].charAt(0).toUpperCase() +
          heading[1].slice(1).toLowerCase();
        state.section = `${name} ${heading[2].toUpperCase()}`;
        state.sectionReset = true;
        state.current = null;
        continue;
      }

      const numbered = Q_PREFIXED.exec(line) ?? NUMBERED.exec(line);
      if (numbered) {
        const number = Number(numbered[1]);
        // "1. Answer any five questions." followed by "1. List…" restarts 1.
        const restartsStem =
          number === state.lastNumber &&
          state.current?.letter === null &&
          state.open !== null &&
          isBareStem(state.open.lines);
        const inSequence = state.sectionReset
          ? number >= 1
          : (number > state.lastNumber && number <= state.lastNumber + 3) ||
            restartsStem;
        if (inSequence) {
          close();
          state.lastNumber = number;
          state.sectionReset = false;
          state.current = { number, letter: null };
          if (!openPart(numbered[2], page.pageNumber)) {
            open(String(number), page.pageNumber, numbered[2]);
          }
          continue;
        }
      }

      if (openPart(line, page.pageNumber)) continue;

      const current = state.open;
      if (!current) continue; // Header and instructions before the first question.
      if (INSTRUCTION.test(line) && !isBareStem(current.lines)) continue;
      const marksOnly = MARKS_ONLY_LINE.exec(
        line.replace(OUTCOME_TAG, " ").trim(),
      );
      if (marksOnly && parseMarks(marksOnly[1]) !== null) {
        current.marks = parseMarks(marksOnly[1]);
        continue;
      }
      current.lines.push(line);
    }
  }
  close();
  return questions;
}

export function extractPaper(
  pages: Page[],
  names: { title: string; fileName: string },
): PaperDraft {
  const firstPage = pages[0]?.content.split("\n").slice(0, 15).join("\n") ?? "";
  const { year, session } = detectSession([
    names.title,
    names.fileName.replace(/[_.]+/g, " "),
    firstPage,
  ]);
  return { year, session, questions: extractQuestions(pages) };
}
