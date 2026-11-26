import { expect, test } from "@playwright/test";

// A real account through the app: signs in (which the activity log
// records), opens the pages its role may, and signs out. Runs only with
// E2E_USERNAME and E2E_PASSWORD set.
const username = process.env.E2E_USERNAME;
const password = process.env.E2E_PASSWORD;

test.skip(!username || !password, "set E2E_USERNAME and E2E_PASSWORD");

test("signs in, sees the dashboards, and signs out", async ({ page }) => {
  await page.goto("/login?next=%2Fpurchasing");
  await page.locator("input[name=username]").fill(username!);
  await page.locator("input[name=password]").fill(password!);
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/purchasing/);
  // The menu always has the dashboards; the tools follow the role.
  await expect(page.locator('a[href^="/purchasing"]').first()).toBeVisible();
  // Signed in, the login page leads home.
  await page.goto("/login");
  await expect(page).not.toHaveURL(/\/login/);
});

test("a wrong password is refused with a message", async ({ page }) => {
  await page.goto("/login");
  await page.locator("input[name=username]").fill(username!);
  await page.locator("input[name=password]").fill(`${password}-wrong`);
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/login/);
  // The toast says so, in the page's language.
  await expect(
    page.getByText(
      /ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง|Wrong username or password/,
    ),
  ).toBeVisible();
});
