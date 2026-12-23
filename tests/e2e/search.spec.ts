import { expect, test } from "@playwright/test";

import { buildTestPdf } from "../fixtures/pdf";
import { signUp, upload } from "./helpers";

const notesPdf = Buffer.from(
  buildTestPdf([
    ["Unit 1: Relational model", "Keys identify tuples uniquely."],
    [
      "Unit 2: Normalisation",
      "A lossless decomposition keeps every original tuple after a join.",
    ],
  ]),
);

test("find a page by its words and open it at that page", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Library" }).click();
  const dialog = await upload(page, [
    { name: "dbms-notes.pdf", mimeType: "application/pdf", buffer: notesPdf },
  ]);
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.getByRole("link", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search$/);

  // Stemming: "decompositions" finds "decomposition".
  const box = page.getByRole("searchbox", { name: "Search your library" });
  await box.fill("decompositions");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=decompositions/);

  const results = page.getByRole("region", { name: /1 file matches/ });
  await expect(results.getByRole("link", { name: "dbms notes" })).toBeVisible();
  await expect(results.locator("mark")).toHaveText(["decomposition"]);

  // The page link opens the resource scrolled to that page.
  await results.getByRole("link", { name: /Page 2/ }).click();
  await expect(page).toHaveURL(/\/library\/[0-9a-f-]{36}#page-2$/);
  await expect(page.locator("#page-2")).toContainText("lossless decomposition");

  // Filters narrow results; an unmatched type shows a helpful empty state.
  await page.goto("/search?q=decomposition&kind=pyq");
  await expect(
    page
      .getByRole("main")
      .getByText("No pages contain the words “decomposition”"),
  ).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Type" })).toContainText(
    "Past paper",
  );
});

test("find a page by describing it in other words", async ({ page }) => {
  // The first run downloads the search model (~34 MB).
  test.setTimeout(120_000);
  await signUp(page);
  await page.getByRole("link", { name: "Library" }).click();
  const dialog = await upload(page, [
    { name: "dbms-notes.pdf", mimeType: "application/pdf", buffer: notesPdf },
  ]);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /Indexing|Downloading/ }),
  ).toBeHidden({ timeout: 90_000 });

  // None of these words appear in the notes.
  await page.goto("/search?q=splitting+a+table+without+losing+data");
  await expect(
    page.getByRole("main").getByText(/No pages contain the words/),
  ).toBeVisible();

  const related = page.getByRole("region", { name: "Related by meaning" });
  const result = related.getByRole("link", { name: /Page 2/ });
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).toContainText("lossless decomposition");
  await result.click();
  await expect(page).toHaveURL(/\/library\/[0-9a-f-]{36}#page-2$/);
});
