import { describe, expect, it } from "vitest";

import { parseOutline, parseSyllabus, toOutline } from "./parse";

describe("parseSyllabus", () => {
  it("reads Anna University style units with dash-separated topics", () => {
    const text = `CS3492 DATABASE MANAGEMENT SYSTEMS
OBJECTIVES: To learn the fundamentals of data models.

UNIT I RELATIONAL DATABASES 10
Purpose of Database System – Views of data – Data Models – Database System Architecture – Introduction to relational databases – Keys – SQL fundamentals

UNIT II DATABASE DESIGN 8
Entity-Relationship model – E-R Diagrams – Functional Dependencies – Non-loss Decomposition – First, Second, Third Normal Forms, Dependency Preservation – Boyce/Codd Normal Form

TOTAL: 45 PERIODS
TEXT BOOKS:
1. Silberschatz, Database System Concepts`;
    expect(parseSyllabus(text)).toEqual([
      {
        title: "Unit 1: Relational Databases",
        topics: [
          "Purpose of Database System",
          "Views of data",
          "Data Models",
          "Database System Architecture",
          "Introduction to relational databases",
          "Keys",
          "SQL fundamentals",
        ],
      },
      {
        title: "Unit 2: Database Design",
        topics: [
          "Entity-Relationship model",
          "E-R Diagrams",
          "Functional Dependencies",
          "Non-loss Decomposition",
          "First, Second, Third Normal Forms, Dependency Preservation",
          "Boyce/Codd Normal Form",
        ],
      },
    ]);
  });

  it("reads modules with hours and bulleted or numbered topics", () => {
    const text = `Module 1: Introduction (8 hours)
- Purpose of DBMS
- Data models.
Module-2 : SQL [10 Hrs]
1. Basic queries
2. Joins and nested queries
a) Views`;
    expect(parseSyllabus(text)).toEqual([
      {
        title: "Unit 1: Introduction",
        topics: ["Purpose of DBMS", "Data models"],
      },
      {
        title: "Unit 2: SQL",
        topics: ["Basic queries", "Joins and nested queries", "Views"],
      },
    ]);
  });

  it("takes topics written on the heading line", () => {
    expect(
      parseSyllabus("Unit 3: Transactions: ACID properties; Serialisability"),
    ).toEqual([
      {
        title: "Unit 3: Transactions",
        topics: ["ACID properties", "Serialisability"],
      },
    ]);
  });

  it("splits a long comma-only list and drops duplicates", () => {
    const topics = [
      "Physical storage media",
      "RAID levels",
      "File organisation",
      "Indexing and hashing",
      "B+ tree index files",
      "Static and dynamic hashing",
      "RAID levels",
    ];
    expect(parseSyllabus(`Chapter 5 Storage\n${topics.join(", ")}`)).toEqual([
      { title: "Unit 5: Storage", topics: topics.slice(0, 6) },
    ]);
  });

  it("falls back to one list of topics when there are no unit headings", () => {
    expect(parseSyllabus("Keys\nJoins\n\n  \nViews")).toEqual([
      { title: "Topics", topics: ["Keys", "Joins", "Views"] },
    ]);
    expect(parseSyllabus("   ")).toEqual([]);
  });

  it("softens shouting headings but keeps acronyms", () => {
    expect(
      parseSyllabus(
        "UNIT 1 SQL FUNDAMENTALS OF DATABASES\nBCNF – ACID PROPERTIES – RAID\nUNIT 2 INTRODUCTION",
      ),
    ).toEqual([
      {
        title: "Unit 1: SQL Fundamentals of Databases",
        topics: ["BCNF", "Acid Properties", "RAID"],
      },
      { title: "Unit 2: Introduction", topics: [] },
    ]);
  });

  it("keeps a unit with no name or topics", () => {
    expect(parseSyllabus("UNIT IV 9")).toEqual([
      { title: "Unit 4", topics: [] },
    ]);
  });
});

describe("outline round trip", () => {
  const units = [
    { title: "Unit 1: Introduction", topics: ["Views of data", "Keys"] },
    { title: "Unit 2", topics: [] },
  ];

  it("writes and reads the same structure", () => {
    const outline = toOutline(units);
    expect(outline).toBe(
      "# Unit 1: Introduction\nViews of data\nKeys\n\n# Unit 2",
    );
    expect(parseOutline(outline)).toEqual({ ok: true, units });
  });

  it("ignores blank lines and extra spaces", () => {
    expect(parseOutline("\n  #   Unit 1  \n\n  Keys  \n")).toEqual({
      ok: true,
      units: [{ title: "Unit 1", topics: ["Keys"] }],
    });
  });

  it("explains what is wrong", () => {
    expect(parseOutline("Keys\n# Unit 1")).toMatchObject({
      ok: false,
      error: expect.stringContaining("Start with a unit line"),
    });
    expect(parseOutline("")).toMatchObject({ ok: false });
    expect(parseOutline("#\nKeys")).toMatchObject({ ok: false });
    expect(parseOutline(`# U\n${"x".repeat(301)}`)).toMatchObject({
      ok: false,
    });
  });
});
