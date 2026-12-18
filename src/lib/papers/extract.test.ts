import { describe, expect, it } from "vitest";

import { detectSession, extractPaper, extractQuestions } from "./extract";

const page = (pageNumber: number, content: string) => ({ pageNumber, content });

describe("extractQuestions", () => {
  it("reads a sectioned paper with choices, outcome tags and marks", () => {
    const questions = extractQuestions([
      page(
        1,
        [
          "Reg. No. :",
          "B.E./B.Tech. DEGREE EXAMINATIONS, NOVEMBER/DECEMBER 2023",
          "CS3492 – DATABASE MANAGEMENT SYSTEMS",
          "(Regulations 2021)",
          "Time : Three hours Maximum : 100 marks",
          "Answer ALL questions.",
          "PART A — (10 × 2 = 20 marks)",
          "1. What is a primary key?",
          "2. Define functional dependency. CO2",
        ].join("\n"),
      ),
      page(
        2,
        [
          "PART B — (5 × 13 = 65 marks)",
          "11. (a) Explain the three-schema architecture",
          "with a neat diagram. (13) CO1",
          "Or",
          "(b) Discuss the ER model with an example. [CO1] (13)",
          "12. (a) (i) Explain BCNF. (7)",
          "(ii) Compare 3NF and BCNF. (6)",
          "-2-",
        ].join("\n"),
      ),
    ]);

    expect(questions).toEqual([
      {
        label: "1",
        section: "Part A",
        pageNumber: 1,
        text: "What is a primary key?",
        marks: null,
      },
      {
        label: "2",
        section: "Part A",
        pageNumber: 1,
        text: "Define functional dependency.",
        marks: null,
      },
      {
        label: "11(a)",
        section: "Part B",
        pageNumber: 2,
        text: "Explain the three-schema architecture with a neat diagram.",
        marks: 13,
      },
      {
        label: "11(b)",
        section: "Part B",
        pageNumber: 2,
        text: "Discuss the ER model with an example.",
        marks: 13,
      },
      {
        label: "12(a)(i)",
        section: "Part B",
        pageNumber: 2,
        text: "Explain BCNF.",
        marks: 7,
      },
      {
        label: "12(a)(ii)",
        section: "Part B",
        pageNumber: 2,
        text: "Compare 3NF and BCNF.",
        marks: 6,
      },
    ]);
  });

  it("reads Q-numbered questions with parts on their own lines", () => {
    const questions = extractQuestions([
      page(
        1,
        [
          "Q1. Attempt the following:",
          "a) Define normalization. 2M",
          "b) What is a transaction? [2 Marks]",
          "Q.2 Explain deadlock detection",
          "in distributed databases.",
          "(10)",
          "Question 3: Write SQL to find the second highest salary. (5 Marks)",
        ].join("\n"),
      ),
    ]);

    expect(
      questions.map(({ label, text, marks }) => ({ label, text, marks })),
    ).toEqual([
      { label: "1(a)", text: "Define normalization.", marks: 2 },
      { label: "1(b)", text: "What is a transaction?", marks: 2 },
      {
        label: "2",
        text: "Explain deadlock detection in distributed databases.",
        marks: 10,
      },
      {
        label: "3",
        text: "Write SQL to find the second highest salary.",
        marks: 5,
      },
    ]);
  });

  it("keeps a stem that asks something of its own", () => {
    const questions = extractQuestions([
      page(
        1,
        "1. Consider the relation R(A, B, C) with A → B.\n(a) Find the keys.\n(b) Is R in 3NF?",
      ),
    ]);
    expect(questions.map((q) => q.label)).toEqual(["1", "1(a)", "1(b)"]);
  });

  it("ignores numbered instructions and lists that break the sequence", () => {
    const questions = extractQuestions([
      page(
        1,
        [
          "Instructions:",
          "1. Answer any five questions.",
          "1. List the ACID properties.",
          "2. Explain them with examples:",
          "2019 was the year of the case study",
          "7. not a question, out of sequence",
          "3. Define a view.",
        ].join("\n"),
      ),
    ]);
    expect(questions.map((q) => [q.label, q.text])).toEqual([
      ["1", "List the ACID properties."],
      [
        "2",
        "Explain them with examples: 2019 was the year of the case study 7. not a question, out of sequence",
      ],
      ["3", "Define a view."],
    ]);
  });

  it("restarts numbering in a new section", () => {
    const questions = extractQuestions([
      page(
        1,
        "Section A\n1. Define DBMS.\n2. Define RDBMS.\nSection B\n1. Explain joins. (10)",
      ),
    ]);
    expect(questions.map((q) => `${q.section} ${q.label}`)).toEqual([
      "Section A 1",
      "Section A 2",
      "Section B 1",
    ]);
  });

  it("returns nothing for text without questions", () => {
    expect(
      extractQuestions([
        page(1, "Lecture notes on joins.\nInner joins match rows."),
      ]),
    ).toEqual([]);
  });

  it("does not mistake the letter after (h) for a roman numeral", () => {
    const parts = "abcdefghi".split("").map((l) => `(${l}) Part ${l}.`);
    const questions = extractQuestions([
      page(1, `1. Answer briefly:\n${parts.join("\n")}`),
    ]);
    expect(questions.at(-1)?.label).toBe("1(i)");
    expect(questions).toHaveLength(9);
  });
});

describe("detectSession", () => {
  it("reads month pairs and years", () => {
    expect(
      detectSession(["DEGREE EXAMINATIONS, NOVEMBER/DECEMBER 2023"]),
    ).toEqual({
      year: 2023,
      session: "November/December",
    });
    expect(detectSession(["dbms apr-may 2019"])).toEqual({
      year: 2019,
      session: "April/May",
    });
    expect(detectSession(["End sem Dec '21"])).toEqual({
      year: 2021,
      session: "December",
    });
  });

  it("reads seasons", () => {
    expect(detectSession(["Winter Examination 2022"])).toEqual({
      year: 2022,
      session: "Winter",
    });
  });

  it("ignores regulation years and leaves conflicting years empty", () => {
    expect(detectSession(["(Regulations 2017)", "Exam 2022"])).toEqual({
      year: 2022,
      session: null,
    });
    expect(detectSession(["Paper 2021", "Reprinted 2023"])).toEqual({
      year: null,
      session: null,
    });
    expect(detectSession(["Dec 21, students"])).toEqual({
      year: null,
      session: null,
    });
  });
});

describe("extractPaper", () => {
  it("prefers the title, then the file name, then the first page", () => {
    const pages = [page(1, "MAY/JUNE 2018\n1. Define a key.")];
    expect(
      extractPaper(pages, { title: "DBMS", fileName: "dbms_nov_dec_2022.pdf" }),
    ).toMatchObject({
      year: 2022,
      session: "November/December",
    });
    expect(
      extractPaper(pages, { title: "DBMS", fileName: "paper.pdf" }),
    ).toMatchObject({
      year: 2018,
      session: "May/June",
      questions: [{ label: "1", text: "Define a key." }],
    });
  });
});
