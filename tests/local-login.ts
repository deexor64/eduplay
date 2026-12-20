import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, type TestContext } from "node:test";
import { chromium } from "playwright-core";

const site = "http://127.0.0.1:3711";
const auth = "http://127.0.0.1:57321";

/** Keep fixture credentials local even if the app was built for another project. */
async function loginPage(context: TestContext) {
  const password = process.env.EDUPLAY_DEMO_PASSWORD;
  assert.ok(password, "Set the same disposable password used by the local demo seed.");
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_TEST_PATH });
  context.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(10000);

  await page.route("**/*", (route) => {
    const { origin } = new URL(route.request().url());
    return origin === site || origin === auth ? route.continue() : route.abort();
  });
  return { page, password };
}

test("one password submission and session check per portal sign-in", async (context) => {
  const { page, password } = await loginPage(context);
  let submissions = 0;
  let sessions = 0;
  // Hold the first attempt so the pending state can be tested without a timing race.
  const firstAttempt = Promise.withResolvers<void>();
  await page.route("**/*", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/auth/v1/token" && request.method() === "POST") {
      submissions++;
      await firstAttempt.promise;
    }
    if (pathname === "/api/session") sessions++;
    await route.fallback();
  });

  await page.goto(site + "/auth/signin");
  const welcome = page.getByText("Voilà! That worked", { exact: true });
  const submit = page.locator('button[type="submit"]');
  await page.locator("#email").fill("student@example.com");
  await page.locator("#password").fill(randomUUID());
  await submit.click();
  try {
    await page.getByText("Signing in…").waitFor();
    assert.equal(await submit.isDisabled(), true);
    await page.evaluate(() => document.querySelector("form")?.requestSubmit());
  } finally {
    firstAttempt.resolve();
  }
  await page.getByText("Check your email and password").waitFor();
  assert.equal(await submit.isEnabled(), true);
  assert.equal(await welcome.count(), 0);
  assert.equal(submissions, 1);
  assert.equal(sessions, 0);

  for (const portal of ["student", "teacher"]) {
    submissions = 0;
    sessions = 0;
    await page.locator("#email").fill(portal + "@example.com");
    await page.locator("#password").fill(password);
    const activities = page.waitForResponse((response) =>
      response.url().startsWith(site + "/api/activities?"),
    );
    await submit.click();
    await welcome.waitFor();
    assert.equal(page.url(), site + "/auth/signin");
    assert.equal(await submit.isDisabled(), true);
    await page.waitForURL(site + "/" + portal + "/activities");
    assert.equal((await activities).status(), 200);
    assert.equal(submissions, 1);
    assert.equal(sessions, 1, portal + " redirect repeated the session check");

    const restored = page.waitForResponse((response) =>
      response.url().startsWith(site + "/api/activities?"),
    );
    await page.reload();
    assert.equal((await restored).status(), 200);
    assert.equal(await welcome.count(), 0);
    assert.equal(sessions, 2, portal + " reload should check the restored session once");

    if (portal === "student") {
      await page.getByTitle("Logout").click();
      await page.getByRole("button", { name: "Yes" }).click();
      await page.waitForURL(site + "/auth/signin");
      await submit.waitFor();
    }
  }
});

test("a rejected session stays blocked and a temporary outage can recover without a password", async (context) => {
  const { page, password } = await loginPage(context);
  let submissions = 0;
  let sessions = 0;
  let failure = 401;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/auth/v1/token" && request.method() === "POST") submissions++;
    if (pathname === "/api/session") {
      sessions++;
      if (failure && sessions <= 4) return route.fulfill({ status: failure });
    }
    await route.fallback();
  });

  await page.goto(site + "/auth/signin");
  await page.locator("#email").fill("student@example.com");
  await page.locator("#password").fill(password);
  await page.locator('button[type="submit"]').click();
  await page.getByRole("alert").filter({ hasText: "Account unavailable" }).waitFor();
  assert.equal(await page.getByText("Voilà! That worked").count(), 0);
  assert.equal(sessions, 1);
  assert.equal(page.url(), site + "/auth/signin");

  failure = 503;
  await page.reload();
  const retry = page.getByRole("button", { name: "Retry" });
  await retry.waitFor();
  assert.equal(sessions, 3);
  assert.equal(page.url(), site + "/auth/signin");

  // The first read after manual retry also fails. The automatic retry must
  // use the existing session and complete the redirect without resubmitting.
  await retry.click();
  await page.waitForURL(site + "/student/activities");
  await page.getByTitle("Logout").waitFor();
  assert.equal(submissions, 1);
  assert.equal(sessions, 5);
});
