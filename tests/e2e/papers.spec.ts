import { expect, test } from "@playwright/test";

import { buildTestPdf } from "../fixtures/pdf";
import { signUp, upload } from "./helpers";

const paperPdf = Buffer.from(
  buildTestPdf([
    [
      "B.E. DEGREE EXAMINATIONS, NOVEMBER/DECEMBER 2023",
      "Database Systems",
      "Answer ALL questions.",
      "PART A",
      "1. Define BCNF and give an example. (2)",
      "2. What are the ACID properties of a transaction? (2)",
    ],
    [
      "PART B",
      "3. Explain how deadlocks are detected",
      "and recovered from in a database. (13)",
      "4. Write short notes on RAID levels. (13)",
    ],
  ]),
);

test("review a past paper and see which topics it asks", async ({ page }) => {
  // The first run downloads the search model (~34 MB).
  test.setTimeout(180_000);
  await signUp(page);

  await page.getByRole("button", { name: "New subject" }).click();
  const subjectDialog = page.getByRole("dialog");
  await subjectDialog.getByLabel("Name").fill("Database Systems");
  await subjectDialog.getByRole("button", { name: "Create subject" }).click();
  await expect(subjectDialog).toBeHidden();

  await page.getByRole("link", { name: "Database Systems" }).click();
  await page.getByRole("button", { name: "Add syllabus" }).click();
  const syllabusDialog = page.getByRole("dialog");
  await syllabusDialog
    .getByLabel("Syllabus text")
    .fill(
      "UNIT I NORMALIZATION\nNormal forms – BCNF\nUNIT II TRANSACTIONS\nACID properties – Deadlocks",
    );
  await syllabusDialog.getByRole("button", { name: "Create outline" }).click();
  await syllabusDialog.getByRole("button", { name: "Save syllabus" }).click();
  await expect(syllabusDialog).toBeHidden();

  await page.getByRole("link", { name: "Library", exact: true }).click();
  const dialog = await upload(
    page,
    [{ name: "dbms-2023.pdf", mimeType: "application/pdf", buffer: paperPdf }],
    { subject: "Database Systems", kind: "Past paper" },
  );
  await dialog.getByRole("button", { name: "Done" }).click();
  await page.getByRole("link", { name: "dbms 2023" }).click();

  // The draft is found from the text; the student reviews it before saving.
  await expect(
    page.getByRole("heading", {
      name: "4 questions found · November/December 2023",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Review questions" }).click();
  await expect(page.getByLabel("Exam year")).toHaveValue("2023");
  await expect(page.getByLabel("Question 3 text")).toHaveValue(
    "Explain how deadlocks are detected and recovered from in a database.",
  );
  await page.getByRole("button", { name: "Delete question 4" }).click();
  await page.getByLabel("Question 1 text").fill("Define BCNF with an example.");
  await page.getByRole("button", { name: "Save questions" }).click();

  await expect(
    page.getByText("3 questions · November/December 2023"),
  ).toBeVisible();
  await expect(page.getByText("Define BCNF with an example.")).toBeVisible();
  await expect(page.getByText("13 marks")).toBeVisible();

  // Questions are matched to topics in the background.
  const topic = (n: number) =>
    page
      .locator('[id^="question-"]')
      .nth(n - 1)
      .getByRole("combobox");
  const chosen = (n: number) => topic(n).locator("option:checked");
  await expect(chosen(1)).toHaveText(/BCNF.*\(automatic\)/, {
    timeout: 90_000,
  });
  await expect(chosen(3)).toHaveText(/Deadlocks.*\(automatic\)/);

  // A hand-picked topic replaces the automatic match.
  await topic(2).selectOption({ label: "ACID properties" });
  await expect(topic(2)).toHaveValue(/[0-9a-f-]{36}/);
  await expect(chosen(2)).toHaveText("ACID properties");

  await page.getByRole("link", { name: "Subjects" }).click();
  await page.getByRole("link", { name: "Database Systems" }).click();
  const exams = page.getByRole("region", { name: "Past papers" });
  await expect(
    exams.getByText("Not enough evidence for a study priority yet."),
  ).toBeVisible();
  await expect(
    exams.getByRole("heading", { name: "Asked so far" }),
  ).toBeVisible();
  const deadlocks = exams
    .getByRole("listitem")
    .filter({ hasText: "Deadlocks" })
    .first();
  await expect(deadlocks).toContainText("Asked in 1 of 1 paper");
  await expect(deadlocks).toContainText("13 marks");
  await deadlocks.getByText("Deadlocks", { exact: true }).click();
  await deadlocks
    .getByRole("link", { name: "November/December 2023 · Q3" })
    .click();
  await expect(page).toHaveURL(
    /\/library\/[0-9a-f-]{36}#question-[0-9a-f-]{36}$/,
  );
});
