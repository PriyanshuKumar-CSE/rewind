import { expect, type Page, test } from "@playwright/test";

import { buildTestPdf } from "../fixtures/pdf";
import { signUp } from "./helpers";

const notesPdf = Buffer.from(
  buildTestPdf([
    [
      "Unit 2: Normalisation",
      "Lossless decomposition preserves all information.",
    ],
    ["Unit 3: Transactions", "ACID properties keep data consistent."],
  ]),
);
const scannedPdf = Buffer.from(buildTestPdf([[], []]));

async function upload(
  page: Page,
  files: { name: string; mimeType: string; buffer: Buffer }[],
) {
  await page
    .getByRole("button", { name: "Upload", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('input[type="file"]').setInputFiles(files);
  await dialog.getByRole("button", { name: /^Upload/ }).click();
  await expect(dialog.getByRole("button", { name: "Done" })).toBeEnabled({
    timeout: 30_000,
  });
  return dialog;
}

test("upload, read, edit, open and delete a resource", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Library" }).click();
  await expect(
    page.getByRole("heading", { name: "Your library is empty" }),
  ).toBeVisible();

  // A text PDF is extracted; a scan-like PDF is kept but flagged; an
  // unsupported file is refused with a reason.
  const dialog = await upload(page, [
    { name: "dbms-unit-2.pdf", mimeType: "application/pdf", buffer: notesPdf },
    {
      name: "scanned-paper.pdf",
      mimeType: "application/pdf",
      buffer: scannedPdf,
    },
    {
      name: "essay.docx",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("x"),
    },
  ]);
  await expect(dialog.getByText("Uploaded and text extracted.")).toBeVisible();
  await expect(dialog.getByText(/No text found/)).toBeVisible();
  await expect(dialog.getByText(/isn't a supported file/)).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  const list = page.getByRole("list").filter({ hasText: "dbms unit 2" });
  await expect(list.getByRole("link", { name: "dbms unit 2" })).toBeVisible();
  await expect(list.getByText("Ready")).toBeVisible();
  await expect(list.getByText("No text yet")).toBeVisible();

  // Uploading the same file again is detected as a duplicate.
  const again = await upload(page, [
    { name: "copy.pdf", mimeType: "application/pdf", buffer: notesPdf },
  ]);
  await expect(
    again.getByText(/Already in your library as “dbms unit 2”/),
  ).toBeVisible();
  await again.getByRole("button", { name: "Done" }).click();

  // The detail page shows extracted text with page numbers.
  await page.getByRole("link", { name: "dbms unit 2" }).click();
  await expect(
    page.getByRole("heading", { name: "dbms unit 2" }),
  ).toBeVisible();
  await expect(page.getByText("Page 2")).toBeVisible();
  await expect(
    page.getByText("Lossless decomposition preserves all information."),
  ).toBeVisible();

  // The original opens through a short-lived signed link.
  const resourceUrl = page.url();
  const fileResponse = await page.request.get(`${resourceUrl}/file`);
  expect(fileResponse.ok()).toBe(true);
  expect(fileResponse.headers()["content-type"]).toContain("application/pdf");

  // Edit details.
  await page.getByRole("link", { name: "Library" }).first().click();
  await page.getByRole("button", { name: "Options for dbms unit 2" }).click();
  await page.getByRole("menuitem", { name: "Edit details" }).click();
  const edit = page.getByRole("dialog");
  await edit.getByLabel("Title").fill("DBMS Unit 2 notes");
  await edit.getByLabel("Type").selectOption("notes");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("link", { name: "DBMS Unit 2 notes" }),
  ).toBeVisible();

  // Delete with confirmation.
  await page
    .getByRole("button", { name: "Options for DBMS Unit 2 notes" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(
    page.getByRole("link", { name: "DBMS Unit 2 notes" }),
  ).toBeHidden();
  const deleted = await page.request.get(`${resourceUrl}/file`, {
    maxRedirects: 0,
  });
  expect(deleted.status()).toBe(404);
});

test("another account cannot see or open someone else's resource", async ({
  browser,
}) => {
  const owner = await browser.newPage();
  await signUp(owner);
  await owner.goto("/library");
  const dialog = await upload(owner, [
    { name: "private.pdf", mimeType: "application/pdf", buffer: notesPdf },
  ]);
  await dialog.getByRole("button", { name: "Done" }).click();
  await owner.getByRole("link", { name: "private" }).click();
  await owner.waitForURL(/\/library\/[0-9a-f-]{36}$/);
  await expect(owner.getByText("Lossless decomposition")).toBeVisible();
  const resourceUrl = owner.url();

  const intruder = await browser.newPage();
  await signUp(intruder);
  // The page streams, so the HTTP status is already sent; what matters is
  // that the intruder gets the not-found page and none of the content.
  await intruder.goto(resourceUrl);
  await expect(
    intruder.getByText("This page could not be found."),
  ).toBeVisible();
  await expect(intruder.getByText("Lossless decomposition")).toHaveCount(0);
  const fileResponse = await intruder.request.get(`${resourceUrl}/file`, {
    maxRedirects: 0,
  });
  expect(fileResponse.status()).toBe(404);
});
