import { expect, type Page } from "@playwright/test";

/**
 * Signs up a fresh account in the browser, checks it lands on the dashboard, then
 * opens Subjects, where most flows start.
 */
export async function signUp(page: Page): Promise<string> {
  const email = `e2e-${crypto.randomUUID()}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  // The first sign-in renders the dashboard, which can take a while on a cold dev server.
  await expect(page).toHaveURL(/\/today$/, { timeout: 20_000 });
  await page.goto("/subjects");
  return email;
}

/** Uploads files through the library's upload dialog and waits for processing. */
export async function upload(
  page: Page,
  files: { name: string; mimeType: string; buffer: Buffer }[],
  options: { subject?: string; kind?: string } = {},
) {
  await page
    .getByRole("button", { name: "Upload", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  if (options.subject) {
    await dialog.getByLabel("Subject").selectOption({ label: options.subject });
  }
  if (options.kind) {
    await dialog.getByLabel("Type").selectOption({ label: options.kind });
  }
  await dialog.locator('input[type="file"]').setInputFiles(files);
  await dialog.getByRole("button", { name: /^Upload/ }).click();
  await expect(dialog.getByRole("button", { name: "Done" })).toBeEnabled({
    timeout: 30_000,
  });
  return dialog;
}
