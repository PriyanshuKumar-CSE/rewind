import { expect, type Page, test } from "@playwright/test";

import { buildScannedPdf } from "../fixtures/pdf";
import { signUp, upload } from "./helpers";

const WIDTH = 900;
const HEIGHT = 420;

/** Photographs a printed-looking page in the browser, as a JPEG. */
async function photographPage(page: Page, lines: string[]): Promise<Buffer> {
  const camera = await page.context().newPage();
  await camera.setViewportSize({ width: WIDTH, height: HEIGHT });
  await camera.setContent(
    `<body style="margin:0;padding:40px;background:#fdfcf8;font:28px/1.5 Georgia,serif;color:#222">${lines
      .map((line) => `<p style="margin:0 0 12px">${line}</p>`)
      .join("")}</body>`,
  );
  const jpeg = await camera.screenshot({ type: "jpeg", quality: 85 });
  await camera.close();
  return jpeg;
}

test("scanned pages are read with OCR and become searchable", async ({
  page,
}) => {
  // The first run downloads the OCR engine and the search model.
  test.setTimeout(240_000);
  await signUp(page);

  const scan = await photographPage(page, [
    "Unit 4: Concurrency control",
    "Two-phase locking guarantees serializable schedules.",
    "A waits-for graph is used for deadlock detection.",
  ]);
  const photo = await photographPage(page, [
    "Photosynthesis converts light energy",
    "into chemical energy stored in glucose.",
  ]);

  await page.getByRole("link", { name: "Library" }).click();
  const dialog = await upload(page, [
    {
      name: "scanned-notes.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(buildScannedPdf(scan, WIDTH, HEIGHT)),
    },
    { name: "board-photo.jpg", mimeType: "image/jpeg", buffer: photo },
  ]);
  await expect(dialog.getByText(/It's a scan or image/)).toHaveCount(2);
  await dialog.getByRole("button", { name: "Done" }).click();

  // Both are read in the background, then the library refreshes.
  const list = page.getByRole("list").filter({ hasText: "scanned notes" });
  await expect(list.getByText("Ready")).toHaveCount(2, { timeout: 180_000 });

  await page.getByRole("link", { name: "scanned notes" }).click();
  await expect(page.getByText(/waits-for graph/)).toBeVisible();
  await expect(
    page.getByText(/Read from a scan with text recognition/),
  ).toBeVisible();

  // OCR text can be corrected by hand, and search uses the correction.
  await page
    .getByRole("button", { name: "Correct the text of page 1" })
    .click();
  const text = page.getByLabel("Text of page 1");
  await text.fill(`${await text.inputValue()}\nWound-wait avoids starvation.`);
  await page.getByRole("button", { name: "Save correction" }).click();
  await expect(page.getByText("Corrected", { exact: true })).toBeVisible();
  await expect(page.getByText(/Wound-wait avoids starvation/)).toBeVisible();

  // Recognized and corrected words are found by keyword search.
  await page.getByRole("link", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("photosynthesis glucose");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: /board photo/ }).first(),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("starvation");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: /scanned notes/ }).first(),
  ).toBeVisible();
});
