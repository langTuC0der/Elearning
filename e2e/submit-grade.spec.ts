import { test, expect } from "@playwright/test";

/**
 * Full journey: Student submits link → Teacher grades.
 *
 * Requires:
 *   RUN_E2E_FULL=1
 *   Local Supabase + Next app with seeded users (see scripts/seed-e2e.mjs)
 *   Env: E2E_STUDENT_EMAIL, E2E_STUDENT_PASSWORD, E2E_TEACHER_EMAIL, E2E_TEACHER_PASSWORD
 *   Optional: E2E_ASSIGNMENT_ID (else discover first "Nộp link" from dashboard)
 */
const fullEnabled = process.env.RUN_E2E_FULL === "1";

test.describe("student submit → teacher grade", () => {
  test.skip(!fullEnabled, "Set RUN_E2E_FULL=1 and seed users to run full E2E");

  const studentEmail = process.env.E2E_STUDENT_EMAIL ?? "student.e2e@example.local";
  const studentPassword = process.env.E2E_STUDENT_PASSWORD ?? "password123";
  const teacherEmail = process.env.E2E_TEACHER_EMAIL ?? "teacher.e2e@example.local";
  const teacherPassword = process.env.E2E_TEACHER_PASSWORD ?? "password123";
  const submissionUrl = `https://example.com/e2e-work-${Date.now()}`;

  test("happy path link submit and grade", async ({ page }) => {
    // --- Student login ---
    await page.goto("/login");
    await page.locator('form').filter({ hasText: "Đăng nhập" }).locator('input[name="email"]').fill(studentEmail);
    await page.locator('form').filter({ hasText: "Đăng nhập" }).locator('input[name="password"]').fill(studentPassword);
    await page.locator('form').filter({ hasText: "Đăng nhập" }).getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    // Open an assignment
    const assignmentId = process.env.E2E_ASSIGNMENT_ID;
    if (assignmentId) {
      await page.goto(`/assignments/${assignmentId}`);
    } else {
      const link = page.getByRole("link", { name: /nộp link/i }).first();
      await expect(link).toBeVisible({ timeout: 15_000 });
      await link.click();
    }

    await expect(page.getByLabel(/dán link bài làm/i)).toBeVisible();
    await page.getByLabel(/dán link bài làm/i).fill(submissionUrl);
    await page.getByRole("button", { name: /nộp bài|cập nhật link/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /thành công/i })).toBeVisible({
      timeout: 15_000,
    });

    // Sign out
    await page.getByRole("button", { name: /đăng xuất/i }).click();
    await expect(page).toHaveURL(/\/login/);

    // --- Teacher login & grade ---
    await page.locator('form').filter({ hasText: "Đăng nhập" }).locator('input[name="email"]').fill(teacherEmail);
    await page.locator('form').filter({ hasText: "Đăng nhập" }).locator('input[name="password"]').fill(teacherPassword);
    await page.locator('form').filter({ hasText: "Đăng nhập" }).getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto(`/teacher/assignments/${process.env.E2E_ASSIGNMENT_ID ?? "e2e00000-0000-4000-8000-000000000002"}`);

    await expect(page.getByRole("link", { name: submissionUrl })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByLabel(/điểm/i).first().fill("9");
    await page.getByLabel(/phản hồi/i).first().fill("Tốt — E2E");
    await page.getByRole("button", { name: /lưu & gửi thông báo/i }).first().click();
    await expect(
      page.getByRole("alert").filter({ hasText: /đã lưu điểm|thông báo/i }).first(),
    ).toBeVisible({ timeout: 15_000 });
  });
});
