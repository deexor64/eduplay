import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, type Page } from "playwright-core";
import { author, library, tabletPlay } from "./local-usability";
import { developmentTarget } from "../prisma/dev-target";
import { prisma } from "@/lib/prisma";
import fill from "@/templates/2-FillWords-tmpl/meta.json";
import name from "@/templates/3-NameItems-tmpl/meta.json";
import sort from "@/templates/1-SortItems-tmpl/meta.json";

const site = "http://127.0.0.1:3711";
const auth = "http://127.0.0.1:57321";
let stage = "local preflight";

async function login(page: Page, portal: string, password: string) {
  await page.goto(site + "/auth/signin");
  await page.locator("#email").fill(portal + "@example.com");
  await page.locator("#password").fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(site + "/" + portal + "/activities");
}

async function complete(page: Page, code: string) {
  if (code === sort.templateCode) {
    const source = page.getByText("Items to Sort").locator("..").getByRole("button");
    const target = page.getByText("Fruits", { exact: true }).locator("..").locator("div").first();
    await source.first().waitFor();
    for (let i = 0; i < 4; i++) {
      const item = await source.first().boundingBox();
      const basket = await target.boundingBox();
      assert.ok(item && basket);
      await page.mouse.move(item.x + 10, item.y + 10);
      await page.mouse.down();
      await page.mouse.move(basket.x + 30, basket.y + 25, { steps: 12 });
      await page.mouse.up();
      assert.equal(await source.count(), 3 - i);
    }
  } else {
    const fields = page.getByRole("textbox");
    await fields.first().waitFor();
    if (code === name.templateCode) {
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll<HTMLImageElement>('img[alt^="Item "]')).every(
          (image) => image.naturalWidth > 0,
        ),
      );
    }
    const values =
      code === fill.templateCode ? [" DOG ", "fox", "dog", "slow", "cat"] : [" DOG ", "horse"];
    assert.equal(await fields.count(), values.length);
    for (const [index, value] of values.entries()) {
      assert.match(
        (await fields.nth(index).getAttribute("aria-label")) ?? "",
        /^(Blank|Name for item) \d+$/,
      );
      await fields.nth(index).fill(value);
    }
  }
}

async function confirm(page: Page, label: string) {
  await page.getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("button", { name: "Yes" }).click();
}

async function closeResult(page: Page, points: number) {
  await page.getByText(points + " / 100", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Close", exact: true }).click();
}

async function run() {
  developmentTarget(process.env, "local");
  assert.equal(process.env.NEXT_PUBLIC_SITE_URL, site);
  const password = process.env.EDUPLAY_DEMO_PASSWORD;
  assert.ok(password);
  const teacher = await prisma.teacher.findFirstOrThrow({
    where: { user: { email: "teacher@example.com" } },
  });
  const pupil = await prisma.student.findFirstOrThrow({
    where: { user: { email: "student@example.com" } },
  });
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_TEST_PATH });
  try {
    const context = await browser.newContext({
      serviceWorkers: "block",
      hasTouch: true,
      viewport: { width: 1360, height: 1000 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    let posts = 0;
    let fail = false;
    await context.route("**/*", (route) => {
      const request = route.request();
      const { origin, pathname } = new URL(request.url());
      if (origin !== site && origin !== auth) return route.abort();
      if (pathname === "/api/progress" && request.method() === "POST") {
        posts++;
        assert.deepEqual(Object.keys(request.postDataJSON()).sort(), [
          "activityID",
          "answers",
          "revision",
        ]);
        if (fail)
          return route.fulfill({ status: 500, json: { status: false, data: "Save failed" } });
      }
      return route.continue();
    });
    const activities = [];
    const section = randomUUID();
    stage = "teacher sign-in";
    await login(page, "teacher", password);
    for (const template of [fill, name, sort]) {
      const { templateCode, title, instructions, activityData } = template.sampleActivity;
      stage = "editor " + templateCode;
      await author(page, templateCode, section);
      const data = {
        section,
        title,
        templateCode,
        instructions,
        activityData,
        createdBy: teacher.teacherID,
      };
      const scored = await prisma.activity.create({
        data: { ...data, isScored: true, status: "PUBLISHED" },
      });
      const practice = await prisma.activity.create({ data: { ...data, status: "PUBLISHED" } });
      const points = template === fill ? 80 : 50;
      activities.push({ templateCode, scored, practice, points });
      for (const path of [
        "/teacher/templates/" + templateCode + "/sample",
        "/teacher/activities/" + scored.activityID,
      ]) {
        stage = "sample or preview " + templateCode;
        await page.goto(site + path);
        await complete(page, templateCode);
        await confirm(page, "Check");
        await closeResult(page, points);
        assert.equal(posts, 0);
      }
    }
    stage = "staff library";
    await library(page, false, section);
    await context.clearCookies();
    await page.evaluate(() => localStorage.clear());
    stage = "pupil sign-in";
    await login(page, "student", password);
    stage = "pupil library";
    await library(page, true, section);
    for (const { templateCode, scored, practice, points } of activities) {
      const before = posts;
      stage = "tablet " + templateCode;
      await tabletPlay(page, templateCode, practice.activityID);
      await page.setViewportSize({ width: 1360, height: 1000 });
      stage = "practice " + templateCode;
      await page.goto(site + "/student/activities/" + practice.activityID);
      await complete(page, templateCode);
      await confirm(page, "Check");
      await closeResult(page, points);
      await confirm(page, "Reset");
      assert.equal(posts, before);
      assert.equal(await prisma.progress.count({ where: { progressOf: practice.activityID } }), 0);

      stage = "failure " + templateCode;
      await page.goto(site + "/student/activities/" + scored.activityID);
      await complete(page, templateCode);
      // Exercise an actual 409 before simulating an unavailable save endpoint.
      await prisma.activity.update({
        where: { activityID: scored.activityID },
        data: { instructions: "Updated instructions" },
      });
      await confirm(page, "Submit");
      await page.getByText(/This activity changed/).waitFor();
      assert.equal(await page.getByText("You scored").count(), 0);
      await page.reload();
      await complete(page, templateCode);
      fail = true;
      await confirm(page, "Submit");
      await page.getByText(/couldn't confirm/).waitFor();
      assert.equal(await page.getByText("You scored").count(), 0);
      await page.getByRole("button", { name: "Close", exact: true }).press("Enter");
      fail = false;
      stage = "retry " + templateCode;
      await confirm(page, "Submit");
      await closeResult(page, points);
      const rows = await prisma.progress.findMany({
        where: { progressOf: scored.activityID, progressFor: pupil.studentID },
      });
      assert.equal(rows.length, 1);
      stage = "completed link " + templateCode;
      await page.goto(site + "/student/activities");
      await page.getByRole("searchbox", { name: "Section" }).fill(section);
      await page.locator('[name="completed"]').selectOption("Completed");
      const popup = page.waitForEvent("popup");
      await page.locator('a[href="/student/progress/' + rows[0].progressID + '"]').tap();
      const savedReview = await popup;
      savedReview.setDefaultTimeout(8000);
      await closeResult(savedReview, points);
      await savedReview.close();
      stage = "review " + templateCode;
      await prisma.activity.update({
        where: { activityID: scored.activityID },
        data: { activityData: {}, status: "UNPUBLISHED" },
      });
      await page.goto(site + "/student/progress/" + rows[0].progressID);
      await closeResult(page, points);
      await page.getByRole("button", { name: /Saved result/ }).click();
      await closeResult(page, points);
      assert.equal(await page.getByRole("button", { name: /^(Submit|Check|Reset)$/ }).count(), 0);
      assert.equal(posts, before + 3);
      stage = "historical review " + templateCode;
      const data =
        templateCode === fill.templateCode
          ? { ...fill.sampleActivity.activityData, used: ["fox", "fox", "dog", "slow", "cat"] }
          : templateCode === name.templateCode
            ? { ...name.sampleActivity.activityData, answers: ["dog", "horse"] }
            : {
                box: [],
                baskets: sort.sampleActivity.activityData.baskets.map(({ basket }, index) => ({
                  basket,
                  items: sort.sampleActivity.activityData.box.slice(index * 2, index * 2 + 2),
                })),
              };
      const historicalActivity = await prisma.activity.create({
        data: {
          section,
          title: scored.title,
          templateCode,
          instructions: scored.instructions,
          createdBy: teacher.teacherID,
          isScored: true,
          activityData: scored.activityData!,
        },
      });
      const historical = await prisma.progress.create({
        data: {
          progressOf: historicalActivity.activityID,
          progressFor: pupil.studentID,
          data,
          baseScore: 13,
          maxScore: 100,
          summery: "Historical",
        },
      });
      await page.goto(site + "/student/progress/" + historical.progressID);
      await closeResult(page, 13);
      await page.getByRole("button", { name: /Historical result/ }).click();
      await closeResult(page, 13);
      assert.equal(await page.getByRole("button", { name: /^(Submit|Check|Reset)$/ }).count(), 0);
      assert.equal(posts, before + 3);
    }
    stage = "dashboard retry";
    await page.route("**/api/progress", (route) => route.abort(), { times: 1 });
    await page.goto(site + "/student/progress");
    await page.getByRole("button", { name: "Retry" }).tap();
    const count = await prisma.progress.count({ where: { progressFor: pupil.studentID } });
    await page
      .getByText("Scored Completions")
      .locator("..")
      .getByText(String(count), { exact: true })
      .waitFor();
    console.log(
      "Editors, libraries, tablet play, samples, previews, practice, failed saves, retries and reviews passed for all three templates.",
    );
  } finally {
    await browser.close();
  }
}

run()
  .catch((error) => {
    console.error("Browser check stopped during", stage, error.name, error.code);
    console.error(
      error.stack
        ?.split("\n")
        .find((line: string) => /local-(assessment|usability).ts:/.test(line)),
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
