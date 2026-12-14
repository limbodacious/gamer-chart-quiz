// Checks the quiz like a visitor would, and saves screenshots + accessibility results for the review agents.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("fs"), path = require("path");
const PAGE = "file://" + path.resolve(__dirname, "../index.html").replace(/\\/g, "/");
fs.mkdirSync(path.resolve(__dirname, "../shots"), { recursive: true });
const shot = (page, name, sel) => (sel ? page.locator(sel) : page).screenshot({ path: `shots/${test.info().project.name}-${name}.png` });

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.goto(PAGE);
});
test.afterEach(async ({ page }) => expect(page.errors, "console errors").toEqual([]));

test("grid has 225 games and no sideways scrolling", async ({ page }) => {
  await expect(page.locator(".cell")).toHaveCount(225);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (test.info().project.name === "phone") expect(wide, "page scrolls sideways on phone").toBe(false);
  await shot(page, "1-start");
});

test("picking games updates the counter and results", async ({ page }) => {
  const cells = page.locator(".cell");
  for (const i of [0, 1, 2, 15, 30, 100]) await cells.nth(i).click();
  await expect(page.locator("#count")).toHaveText("6 of 225 played");
  await expect(cells.nth(0)).toHaveAttribute("aria-checked", "true");
  await page.locator("#go").click();
  await expect(page.locator("#verdict")).toContainText("gamer");
  await shot(page, "2-results", "#results");
  await cells.nth(0).click();
  await expect(page.locator("#count")).toHaveText("5 of 225 played");
});

test("shared link restores picks", async ({ page }) => {
  for (const i of [3, 4, 5, 6, 7]) await page.locator(".cell").nth(i).click();
  await page.locator("#go").click();
  const url = page.url();
  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank"); await page.goto(url);
  await expect(page.locator("#count")).toHaveText("5 of 225 played");
  await expect(page.locator("#results")).toBeVisible();
  await shot(page, "3-shared-link");
  await shot(page, "3-shared-link-results", "#results");
});

test("search", async ({ page }) => {
  await page.fill("#q", "souls");
  expect(await page.locator(".cell:not(.hidden)").count()).toBeGreaterThan(2);
  await page.fill("#q", "");
  expect(await page.locator(".cell:not(.hidden)").count()).toBe(225);
});

test("keyboard: Space picks a focused game", async ({ page }) => {
  await page.locator(".cell").first().focus();
  await page.keyboard.press(" ");
  await expect(page.locator("#count")).toHaveText("1 of 225 played");
});

test("accessibility scan (axe)", async ({ page }) => {
  const r = await new AxeBuilder({ page }).analyze();
  fs.writeFileSync(`shots/axe-${test.info().project.name}.json`, JSON.stringify(r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })), null, 1));
  const serious = r.violations.filter(v => ["serious", "critical"].includes(v.impact)).map(v => `${v.id} (${v.nodes.length})`);
  expect(serious, "serious accessibility problems").toEqual([]);
});

test("Results stays disabled until 5 picks", async ({ page }) => {
  const go = page.locator("#go"), cells = page.locator(".cell");
  await expect(go).toBeDisabled();
  for (const i of [0, 1, 2, 3]) await cells.nth(i).click();
  await expect(go).toBeDisabled();
  await cells.nth(4).click();
  await expect(go).toBeEnabled();
  await expect(go).toHaveText("Results");
});

test("shared view: own picks survive, button returns to own quiz", async ({ page }) => {
  for (const i of [10, 11, 12, 13, 14, 20]) await page.locator(".cell").nth(i).click();   // my own 6 picks, saved
  const mine = await page.evaluate(() => localStorage.getItem("gcq-picks"));
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");                                                      // someone else's link: cells 0-4
  await expect(page.locator("#sharedbar")).toBeVisible();
  await expect(page.locator("#count")).toHaveText("5 of 225 played");
  expect(await page.evaluate(() => localStorage.getItem("gcq-picks")), "shared view overwrote my picks").toBe(mine);
  await page.locator("#mine").click();
  await expect(page.locator("#count")).toHaveText("6 of 225 played");
  expect(page.url()).not.toContain("#p=");
});

test("arrow keys move focus; hidden search results can't be focused", async ({ page }) => {
  await page.locator(".cell").first().focus();
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => document.activeElement.dataset.i)).toBe("1");
  expect(await page.locator('.cell[tabindex="0"]').count()).toBe(1);
  await page.fill("#q", "zelda");
  const visible = await page.locator(".cell").evaluateAll(els => els.filter(e => getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden").length);
  expect(visible).toBeLessThan(5);
  expect(visible).toBeGreaterThan(0);
});

test("ties: picks spread evenly name no winner", async ({ page }) => {
  for (const i of [0, 16, 32, 48, 64]) await page.locator(".cell").nth(i).click();     // one per row and column
  await page.locator("#go").click();
  await expect(page.locator("#verdict")).toContainText("bit of everything");
  await expect(page.locator("#blurb")).not.toContainText("sits in");
});

test("shared view speaks in third person", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");
  await expect(page.locator("#verdict")).toContainText("They're");
  await expect(page.locator("#results")).not.toContainText("You're");
  await expect(page.locator("#results")).not.toContainText("you played");
});

test("dark mode screenshots", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await shot(page, "4-dark-start");
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");
  await shot(page, "4-dark-shared", "#results");
});

test("shared view: grammar, hidden bottom bar, phone stats 2x2", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");                    // cells 0-4: Artificial row only
  await expect(page.locator("#verdict")).toHaveText(/They're a mostly Artificial gamer/);
  expect(await page.locator("#verdict").textContent()).not.toMatch(/\ba [AEIOU]/);
  await expect(page.locator(".bar-bottom")).toBeHidden();
  if (test.info().project.name === "phone") {
    const tops = await page.locator("#stats .stat").evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size, "stats should sit in 2 lines").toBe(2);
  }
  await page.locator("#mine").click();
  await expect(page.locator(".bar-bottom")).toBeVisible();
});
