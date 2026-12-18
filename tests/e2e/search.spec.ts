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
  await expect(page.getByText("No matches for “decomposition”")).toBeVisible();
  await expect(page.getByLabel("Type")).toHaveValue("pyq");
});
