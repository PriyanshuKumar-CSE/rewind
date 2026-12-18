import { expect, type Page } from "@playwright/test";

/** Signs up a fresh account in the browser and waits for the app to load. */
export async function signUp(page: Page): Promise<string> {
  const email = `e2e-${crypto.randomUUID()}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/subjects$/);
  return email;
}
