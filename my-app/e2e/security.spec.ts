import { expect, test } from "@playwright/test";

// What anyone not signed in meets: the way to the login page, and the
// protections every response carries. Signs no one in; writes nothing.

test("a page sends someone not signed in to the login page, and back after", async ({
  page,
}) => {
  await page.goto("/purchasing?factory=H7");
  await expect(page).toHaveURL(/\/login\?next=%2Fpurchasing%3Ffactory%3DH7/);
  await expect(page.locator("form input[name=username]")).toBeVisible();
});

test("the login page runs only its own scripts (CSP nonce)", async ({
  page,
}) => {
  const refused: string[] = [];

  page.on("console", (message) => {
    if (/Content Security Policy|Refused to/.test(message.text())) {
      refused.push(message.text());
    }
  });
  const response = await page.goto("/login");
  const csp = response?.headers()["content-security-policy"] ?? "";
  const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];

  expect(nonce).toBeTruthy();
  expect(csp).toContain("'strict-dynamic'");
  expect(csp).toContain("frame-ancestors 'none'");
  // Every script the server sent carries this response's nonce; the
  // scripts those load later are allowed by 'strict-dynamic'.
  const html = (await response?.text()) ?? "";
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];

  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.every((tag) => tag.includes(`nonce="${nonce}"`))).toBe(true);
  await page.waitForLoadState("networkidle");
  expect(refused).toEqual([]);
});

test("injected markup cannot run code", async ({ page }) => {
  await page.goto("/login");
  // As cross-site scripting would put it in a page: inline code in HTML.
  const ran = await page.evaluate(async () => {
    const win = window as unknown as { injected?: boolean };
    const holder = document.createElement("div");

    holder.innerHTML =
      '<img src="data:," onerror="window.injected = true">' +
      '<a id="injected" href="#" onclick="window.injected = true">x</a>';
    document.body.appendChild(holder);
    document.getElementById("injected")?.click();
    await new Promise((resolve) => setTimeout(resolve, 200));

    return win.injected === true;
  });

  expect(ran).toBe(false);
});

test("every response forbids framing and sniffing", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
});

test("the API answers no one not signed in", async ({ request }) => {
  for (const path of [
    "/api/export/lines",
    "/api/analysis/export",
    "/api/analysis/preview?w=volume-monthly.line.6",
  ]) {
    expect((await request.get(path)).status(), path).toBe(401);
  }
});

test("the API refuses a call from another site's page", async ({ request }) => {
  const response = await request.get("/api/export/lines", {
    headers: { "sec-fetch-site": "cross-site" },
  });

  expect(response.status()).toBe(403);
});
