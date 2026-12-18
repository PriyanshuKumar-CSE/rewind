import { expect, test } from "@playwright/test";

import { buildTestPdf } from "../fixtures/pdf";
import { signUp, upload } from "./helpers";

const notesPdf = Buffer.from(
  buildTestPdf([
    ["Normal forms", "A relation is in BCNF when every determinant is a key."],
    ["Transactions", "ACID: atomicity, consistency, isolation, durability."],
  ]),
);

const syllabus = `CS301 DATABASE SYSTEMS
UNIT I NORMALIZATION 9
Normal forms – BCNF
UNIT II TRANSACTIONS 9
ACID properties – RAID levels
TEXT BOOKS
1. Some book`;

test("add a syllabus and see which topics the notes cover", async ({
  page,
}) => {
  // The first run downloads the search model (~34 MB).
  test.setTimeout(150_000);
  await signUp(page);

  await page.getByRole("button", { name: "New subject" }).click();
  const subjectDialog = page.getByRole("dialog");
  await subjectDialog.getByLabel("Name").fill("Database Systems");
  await subjectDialog.getByRole("button", { name: "Create subject" }).click();
  await expect(subjectDialog).toBeHidden();

  await page.getByRole("link", { name: "Library" }).click();
  const dialog = await upload(
    page,
    [{ name: "dbms-notes.pdf", mimeType: "application/pdf", buffer: notesPdf }],
    { subject: "Database Systems" },
  );
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.getByRole("link", { name: "Subjects" }).click();
  await page.getByRole("link", { name: "Database Systems" }).click();
  await expect(
    page.getByRole("heading", { name: "Database Systems", level: 1 }),
  ).toBeVisible();

  // Draft from pasted text, review the outline, then save.
  await page.getByRole("button", { name: "Add syllabus" }).click();
  const syllabusDialog = page.getByRole("dialog");
  await syllabusDialog.getByLabel("Syllabus text").fill(syllabus);
  await syllabusDialog.getByRole("button", { name: "Create outline" }).click();
  const outline = syllabusDialog.getByLabel("Units and topics");
  await expect(outline).toHaveValue(
    "# Unit 1: Normalization\nNormal forms\nBCNF\n\n# Unit 2: Transactions\nACID properties\nRAID levels",
  );
  await expect(syllabusDialog.getByText("2 units · 4 topics")).toBeVisible();
  await outline.fill(
    "# Unit 1: Normalization\nNormal forms and BCNF\n\n# Unit 2: Transactions\nACID properties\nRAID levels",
  );
  await syllabusDialog.getByRole("button", { name: "Save syllabus" }).click();
  await expect(syllabusDialog).toBeHidden();

  const unit1 = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Unit 1: Normalization" }),
  });
  const unit2 = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Unit 2: Transactions" }),
  });

  // Topics are matched in the background, then the page refreshes.
  await expect(unit1.getByText(/1 page/)).toBeVisible({ timeout: 90_000 });
  await expect(unit2.getByText("No material yet")).toBeVisible();

  await unit1.getByText("Normal forms and BCNF").click();
  await unit1.getByRole("link", { name: /dbms notes · Page 1/ }).click();
  await expect(page).toHaveURL(/\/library\/[0-9a-f-]{36}#page-1$/);
});
