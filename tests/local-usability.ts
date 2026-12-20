import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import fill from "@/templates/2-FillWords-tmpl/meta.json";
import name from "@/templates/3-NameItems-tmpl/meta.json";
import sort from "@/templates/1-SortItems-tmpl/meta.json";

const site = "http://127.0.0.1:3711";
const tablet = { width: 600, height: 800 };

/** Exercise the actual editor and preview, including validation before upload. */
export async function author(page: Page, templateCode: string, section: string) {
  await page.goto(site + "/teacher/templates/" + templateCode + "/create");
  await page.locator("#section-input").fill(section);
  await page.locator("#lesson-title").fill("Browser fixture");
  await page.locator("#lesson-desc").fill("Try this exercise.");
  const save = page.getByRole("button", { name: "Save", exact: true });
  if (templateCode === fill.templateCode) {
    const passage = page.getByPlaceholder(/Write your paragraph/);
    await passage.fill("No missing words.");
    await save.click();
    await page.getByText(/Add at least one complete/).waitFor();
    await passage.fill("The [[[fox]]] jumps.");
  } else if (templateCode === name.templateCode) {
    await page.getByPlaceholder("Enter item name...").fill("dog");
    await page
      .locator('input[type="file"]')
      .setInputFiles("public/templates/3-NameItems-tmpl/dog.jpg");
  } else {
    await page.getByPlaceholder(/Basket 1 Title/).fill("Fruit");
    await page.getByPlaceholder("Item Text").fill("Pear");
  }
  await page.getByRole("checkbox").last().check();
  const popup = page.waitForEvent("popup");
  await save.click();
  const preview = await popup;
  preview.setDefaultTimeout(8000);
  await preview.getByText("Browser fixture", { exact: true }).waitFor();
  await preview.getByRole("button", { name: "Check", exact: true }).waitFor();
  await preview.close();
}

/** Run after the six play fixtures exist and before the scored lessons are withdrawn. */
export async function library(page: Page, pupil: boolean, section: string) {
  await page.goto(site + (pupil ? "/student" : "/teacher") + "/activities");
  const filter = page.getByRole("searchbox", { name: "Section" });
  await filter.fill(section);
  await page.getByRole("combobox", { name: "Items per page" }).selectOption("5");
  await page.getByText("Page 1 of 2").waitFor();
  await page.getByRole("button", { name: "Next page" }).tap();
  await page.getByText("Page 2 of 2").waitFor();
  const choice = page.locator(pupil ? '[name="completed"]' : '[name="status"]');
  await choice.selectOption(pupil ? "Completed" : "DELETED");
  await page.getByText(/No activities match/).waitFor();
  await page.getByText("Page 1 of 1").waitFor();
  await page.route("**/api/activities?*", (route) => route.abort(), { times: 1 });
  await choice.selectOption(pupil ? "Not Completed" : "PUBLISHED");
  await page.getByRole("button", { name: "Retry" }).press("Enter");
  await page.getByText("Page 1 of 2").waitFor();
  assert.equal(await filter.inputValue(), section);
  if (pupil) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("form").evaluate((element) => {
      if (element.scrollWidth > element.clientWidth) throw Error("Filters overflow");
    });
    await page.setViewportSize(tablet);
  } else {
    assert.equal(await page.getByRole("button", { name: /Publish|Delete/ }).count(), 0);
  }
}

/** Touch emulation and keyboard input use the same unsaved practice state. */
export async function tabletPlay(page: Page, code: string, activityID: string) {
  await page.setViewportSize(tablet);
  await page.route("**/api/activities/" + activityID, (route) => route.abort(), { times: 1 });
  await page.goto(site + "/student/activities/" + activityID);
  await page.getByRole("button", { name: "Retry" }).tap();
  const instructions = page.getByRole("button", { name: /Instructions/ });
  await instructions.press("Enter");
  assert.equal(await instructions.getAttribute("aria-expanded"), "true");
  await instructions.tap();
  if (code === sort.templateCode) {
    await page.getByRole("button", { name: "Choose baskets" }).tap();
    const baskets = page.getByRole("combobox");
    assert.equal(await baskets.count(), 4);
    for (const basket of await baskets.all()) {
      await basket.press("ArrowDown");
      assert.equal(await basket.inputValue(), "t1");
    }
  } else {
    if (code === name.templateCode) {
      assert.equal(await page.getByRole("img", { name: /^Item [12]$/ }).count(), 2);
    }
    const values =
      code === fill.templateCode ? ["dog", "fox", "dog", "slow", "cat"] : ["dog", "horse"];
    for (const [index, value] of values.entries()) {
      const label = (code === fill.templateCode ? "Blank " : "Name for item ") + (index + 1);
      const input = page.getByRole("textbox", { name: label, exact: true });
      await input.tap();
      await page.keyboard.type(value);
    }
  }
  await page.getByRole("button", { name: "Show Guide" }).tap();
  await page.getByRole("dialog", { name: "Practice guide" }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
    "Show Guide",
  );
  await page.getByRole("button", { name: "Check", exact: true }).press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Yes" }).press("Enter");
  await page.getByText("You scored").waitFor();
  await page.keyboard.press("Escape");
  await page.getByText("✓ Correct", { exact: true }).first().waitFor();
  await page.getByText("✗ Incorrect", { exact: true }).first().waitFor();
  assert.ok(await page.locator('[aria-describedby^="feedback-"]').count());
}
