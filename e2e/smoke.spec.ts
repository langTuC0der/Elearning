import { test, expect } from "@playwright/test";

/**
 * Smoke E2E — always runnable without seeded data.
 * Full Student→Teacher flow is in submit-grade.spec.ts (needs RUN_E2E_FULL=1 + seed).
 */
test.describe("smoke", () => {
  test("landing page shows product pitch", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /nộp bài tập bằng link/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /đăng nhập/i })).toBeVisible();
  });

  test("login page has sign-in and sign-up forms", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /đăng nhập/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /đăng ký/i })).toBeVisible();
    await expect(page.locator('input[name="email"]').first()).toBeVisible();
    await expect(page.locator('input[name="password"]').first()).toBeVisible();
  });

  test("protected dashboard redirects anonymous to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
