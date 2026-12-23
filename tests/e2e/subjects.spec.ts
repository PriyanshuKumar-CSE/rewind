import { expect, test } from "@playwright/test";

import { signUp } from "./helpers";

test("signed-out visitors sign in, then return where they were", async ({
  page,
}) => {
  const email = await signUp(page);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);

  await page.goto("/planner");
  await expect(page).toHaveURL(/\/login\?next=%2Fplanner$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/planner$/);
});

test("sign-in shows a clear error for wrong credentials and keeps the email", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@example.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "don't match an account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("nobody@example.test");
});

test("a new student can organise semesters and subjects", async ({ page }) => {
  await signUp(page);

  // Empty state for a brand-new account.
  await expect(
    page.getByRole("heading", { name: "Add your first subject" }),
  ).toBeVisible();

  // Create a semester.
  await page.getByRole("button", { name: "New semester" }).click();
  const periodDialog = page.getByRole("dialog");
  await periodDialog.getByLabel("Name").fill("Semester 5");
  await periodDialog.getByRole("button", { name: "Create semester" }).click();
  await expect(page.getByRole("heading", { name: "Semester 5" })).toBeVisible();

  // Validation: an empty name keeps the dialog open with an inline error.
  await page.getByRole("button", { name: "Add subject" }).click();
  const subjectDialog = page.getByRole("dialog");
  await subjectDialog.getByRole("button", { name: "Create subject" }).click();
  await expect(
    subjectDialog.getByText("Give the subject a name"),
  ).toBeVisible();

  // Create a subject inside the semester.
  await subjectDialog.getByLabel("Name").fill("Database Systems");
  await subjectDialog.getByLabel(/Code/).fill("CS301");
  await expect(subjectDialog.getByLabel("Semester")).toHaveValue(/.+/);
  await subjectDialog.getByRole("button", { name: "Create subject" }).click();
  await expect(subjectDialog).toBeHidden();
  const semester = page.getByRole("region", { name: "Semester 5" });
  await expect(
    semester.getByRole("heading", { name: "Database Systems" }),
  ).toBeVisible();
  await expect(semester.getByText("CS301")).toBeVisible();

  // Rename it.
  await page
    .getByRole("button", { name: "Options for Database Systems" })
    .click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("DBMS");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save changes" })
    .click();
  await expect(semester.getByRole("heading", { name: "DBMS" })).toBeVisible();

  // Archive, then find it under Archived.
  await page.getByRole("button", { name: "Options for DBMS" }).click();
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await expect(
    semester.getByText("No subjects in this semester yet."),
  ).toBeVisible();
  await page.getByText("Archived (1)").click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();

  // Delete it, with confirmation.
  await page.getByRole("button", { name: "Options for DBMS" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete subject" })
    .click();
  await expect(page.getByText("Archived (1)")).toBeHidden();

  // Sign out.
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
});
