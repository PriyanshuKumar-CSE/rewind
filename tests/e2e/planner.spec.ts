import { expect, test } from "@playwright/test";

import { signUp } from "./helpers";

const syllabus = `UNIT I PROCESSES 9
Scheduling – Deadlocks
UNIT II MEMORY 9
Paging – Virtual memory`;

/** A date some days from now, as the date input wants it. */
function daysFromNow(days: number) {
  const date = new Date(Date.now() + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

test("plan study before an exam and tick off today's sessions", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signUp(page);

  await page.getByRole("button", { name: "New subject" }).click();
  const subjectDialog = page.getByRole("dialog");
  await subjectDialog.getByLabel("Name").fill("Operating Systems");
  await subjectDialog.getByRole("button", { name: "Create subject" }).click();
  await expect(subjectDialog).toBeHidden();

  await page.getByRole("link", { name: "Operating Systems" }).click();
  await page.getByRole("button", { name: "Add syllabus" }).click();
  const syllabusDialog = page.getByRole("dialog");
  await syllabusDialog.getByLabel("Syllabus text").fill(syllabus);
  await syllabusDialog.getByRole("button", { name: "Create outline" }).click();
  await expect(syllabusDialog.getByText("2 units · 4 topics")).toBeVisible();
  await syllabusDialog.getByRole("button", { name: "Save syllabus" }).click();
  await expect(syllabusDialog).toBeHidden();

  // The dashboard walks a new student through setup.
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Get set up" })).toBeVisible();
  await page.getByRole("link", { name: "Plan my study" }).click();

  // The plan needs an exam date first.
  await expect(
    page.getByRole("heading", { name: "Plan your study before the exams" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create my plan" }),
  ).toBeDisabled();
  const examDate = page.getByRole("textbox", { name: "Operating Systems" });
  await examDate.fill(daysFromNow(10));
  await examDate.press("Enter");
  await expect(page.getByText("Exam date saved.")).toBeVisible();

  await page.getByRole("button", { name: "Create my plan" }).click();
  await expect(page.getByText(/^Plan updated/)).toBeVisible();
  const today = page.getByRole("region", { name: /^Today/ });
  await expect(today.getByRole("listitem").first()).toBeVisible();

  // Tick off the first session, then see it on the dashboard.
  const first = today.getByRole("button", { name: /^Mark “.+” done$/ }).first();
  const title = (await first.getAttribute("aria-label"))!.slice(6, -6);
  await first.click();
  await expect(
    today.getByRole("button", { name: `Mark “${title}” not done` }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText(/^1\/\d+ done/)).toBeVisible();

  // Marking a topic done takes it out of the plan.
  await page.goto("/planner/topics");
  const progress = page.getByRole("combobox", { name: "Progress on Paging" });
  await progress.selectOption({ label: "Done" });
  await expect(
    page.getByText("Marked done. Its planned sessions are cleared."),
  ).toBeVisible();
  await expect(progress).toHaveValue("done");
});
