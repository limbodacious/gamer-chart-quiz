// Checks the paged quiz like a visitor would, and saves screenshots + accessibility results for the review agents.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("fs"), path = require("path");
const PAGE = "file://" + path.resolve(__dirname, "../index.html").replace(/\\/g, "/");
const COVER_IMAGE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJxkAAAAASUVORK5CYII=", "base64");
fs.mkdirSync(path.resolve(__dirname, "../shots"), { recursive: true });
const shot = (page, name, sel) => (sel ? page.locator(sel) : page).screenshot({ path: `shots/${test.info().project.name}-${name}.png` });

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => {
    if (m.type() === "error" && !m.location().url.startsWith("https://images.igdb.com/")) {
      page.errors.push(m.text());
    }
  });
  if (!process.env.LIVE_IGDB_COVERS) {
    await page.route("https://images.igdb.com/**", route => route.fulfill({
      contentType: "image/png", body: COVER_IMAGE,
    }));
  }
  await page.goto(PAGE);
});
test.afterEach(async ({ page }) => expect(page.errors, "console errors").toEqual([]));

// Move to chart row r (0-based) with Back/Next
async function goRow(page, r) {
  const want = `Row ${r + 1} / 15`;
  for (let k = 0; k < 40 && (await page.locator("#prog").textContent()) !== want; k++) {
    const cur = +(await page.locator("#prog").textContent()).match(/Row (\d+)/)[1];
    await page.locator(cur - 1 < r ? "#next" : "#back").click();
  }
  await expect(page.locator("#prog")).toHaveText(want);
}
// Pick games by chart index (0-224), moving between rows as needed
async function pick(page, ids) {
  for (const i of ids) { await goRow(page, Math.floor(i / 15)); await page.locator(".cell").nth(i % 15).click(); }
}
async function start(page) { await page.locator("#go-start").click(); await expect(page.locator("#quiz")).toBeVisible(); }

test("start screen, then 15 tiles per row and no sideways scrolling", async ({ page }) => {
  await expect(page.locator("#start h1")).toContainText("What would 4chan think");
  await expect(page.locator("#go-start")).toBeVisible();
  await expect(page.locator("#quiz")).toBeHidden();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  expect(await wide(), "start scrolls sideways").toBe(false);
  await shot(page, "1-start");
  await start(page);
  await expect(page.locator("#prog")).toHaveText("Row 1 / 15");
  await expect(page.locator("#rowname")).toHaveText("Artificial");
  await expect(page.locator(".cell")).toHaveCount(15);
  expect(await wide(), "quiz scrolls sideways").toBe(false);
  await expect(page.locator("#bar")).toHaveJSProperty("value", 1);
  if (process.env.LIVE_IGDB_COVERS) {
    await page.locator(".cell img").evaluateAll(images => Promise.all(
      images.filter(image => image.getBoundingClientRect().top < innerHeight)
        .map(image => image.decode())));
    await expect.poll(() => page.locator('.cell[data-i="0"] img').evaluate(image => image.naturalWidth))
      .toBeGreaterThan(0);
  }
  await shot(page, "1-row");
});

test("paging: Next, Back, progress, last row", async ({ page }) => {
  await start(page);
  await page.locator("#next").click();
  await expect(page.locator("#prog")).toHaveText("Row 2 / 15");
  await expect(page.locator("#rowname")).toHaveText("Fake");
  await page.locator("#back").click();
  await expect(page.locator("#prog")).toHaveText("Row 1 / 15");
  await goRow(page, 14);
  await expect(page.locator("#rowname")).toHaveText("Grug");
  await expect(page.locator("#bar")).toHaveJSProperty("value", 15);
  await page.locator("#back").click();
  await expect(page.locator("#prog")).toHaveText("Row 14 / 15");
  await goRow(page, 0);
  await page.locator("#back").click();                       // Back on row 1 returns to the start screen
  await expect(page.locator("#start")).toBeVisible();
});

test("picking games updates the counter and results", async ({ page }) => {
  await start(page);
  await pick(page, [0, 1, 2, 15, 30, 100]);
  await expect(page.locator("#count")).toHaveText("6 of 225 played");
  await goRow(page, 0);
  await expect(page.locator(".cell").nth(0)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".cell").nth(3)).toHaveAttribute("aria-checked", "false");
  await page.locator("#finish").click();
  await expect(page.locator("#verdict")).toContainText("gamer");
  await expect(page.locator("#mini span.on")).toHaveCount(6);
  await shot(page, "2-results");
  await page.locator("#edit").click();
  await goRow(page, 0);
  await page.locator(".cell").nth(0).click();
  await expect(page.locator("#count")).toHaveText("5 of 225 played");
});

test("tiles show year and genre small under the title", async ({ page }) => {
  await start(page);
  const first = page.locator(".cell").first();
  await expect(first.locator(".t")).toHaveText("Dark Souls III");
  await expect(first.locator(".m")).toContainText(/\d{4}/);
  await shot(page, "1-tiles-picked");
  await goRow(page, 2);
  const superstar = page.locator(".cell").filter({ hasText: "Mario & Luigi: Superstar Saga" });
  await expect(superstar.locator(".m")).toHaveText("2017 · Role-playing (RPG)");
});

test("covers have a fallback when the image is unavailable", async ({ page }) => {
  const cover = "https://images.igdb.com/**";
  await page.route(cover, route => route.fulfill({
    contentType: "image/png",
    body: COVER_IMAGE,
  }));
  await start(page);
  const first = page.locator('.cell[data-i="0"]');
  await expect(first.locator("img")).toHaveJSProperty("naturalWidth", 1);
  await expect(page.locator('.cell[data-i="4"] .ph')).toBeVisible();

  await page.unroute(cover);
  await page.route(cover, route => route.fulfill({ contentType: "image/jpeg", body: "" }));
  await page.reload();
  await start(page);
  await expect(first.locator(".ph")).toHaveText("D");
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", "true");
});

test("shared link restores picks", async ({ page }) => {
  await start(page);
  await pick(page, [3, 4, 5, 6, 7]);
  await page.locator("#finish").click();
  const url = page.url();
  expect(url).toContain("#p=");
  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank"); await page.goto(url);
  await expect(page.locator("#results")).toBeVisible();
  await expect(page.locator("#stats .stat .n").first()).toHaveText("5");
  await shot(page, "3-shared-link");
});

test("a link made before the restyle still opens the right result", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");           // cells 0-4, the Artificial row
  await expect(page.locator("#verdict")).toHaveText(/They're a mostly Artificial gamer/);
  await expect(page.locator("#mini span.on")).toHaveCount(5);
  for (const i of [0, 1, 2, 3, 4]) await expect(page.locator("#mini span").nth(i)).toHaveClass("on");
});

test("search jumps to the game's row", async ({ page }) => {
  await start(page);
  await page.fill("#q", "souls");
  expect(await page.locator("#hits button").count()).toBeGreaterThan(2);
  const second = page.locator("#hits button").nth(1);
  const name = (await second.locator("span").first().textContent()), rowName = await second.locator(".where").textContent();
  await second.click();
  await expect(page.locator("#rowname")).toHaveText(rowName);
  expect(await page.evaluate(() => document.activeElement.textContent)).toContain(name);
  await expect(page.locator("#hits")).toBeHidden();
  await page.fill("#q", "zzzzqq");
  await expect(page.locator("#hits")).toContainText("No game");
});

test("keyboard: Space and Enter pick, arrows move, one tab stop", async ({ page }) => {
  await start(page);
  await page.locator(".cell").first().focus();
  await page.keyboard.press(" ");
  await expect(page.locator("#count")).toHaveText("1 of 225 played");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => document.activeElement.dataset.i)).toBe("1");
  await page.keyboard.press("Enter");
  await expect(page.locator("#count")).toHaveText("2 of 225 played");
  await page.keyboard.press("ArrowDown");
  const cols = await page.evaluate(() => getComputedStyle(document.getElementById("tiles")).gridTemplateColumns.split(" ").length);
  expect(await page.evaluate(() => +document.activeElement.dataset.i)).toBe(1 + cols);
  await page.keyboard.press("Home");
  expect(await page.evaluate(() => document.activeElement.dataset.i)).toBe("0");
  expect(await page.locator('.cell[tabindex="0"]').count()).toBe(1);
});

test("accessibility scan (axe) on start, quiz and results", async ({ page }) => {
  const scan = async name => {
    const r = await new AxeBuilder({ page }).analyze();
    fs.writeFileSync(`shots/axe-${test.info().project.name}-${name}.json`, JSON.stringify(r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })), null, 1));
    if (r.violations.length) console.log(JSON.stringify(r.violations.map(v => v.nodes.map(n => [n.html.slice(0,120), n.any.map(a => a.message).join(" ")])))); expect(r.violations.map(v => `${name}: ${v.id} (${v.nodes.length})`), "accessibility problems").toEqual([]);
  };
  await scan("start");
  await start(page);
  await pick(page, [0, 1, 2, 3, 4, 20]);
  await goRow(page, 1);
  await page.fill("#q", "souls");
  await scan("quiz");
  await page.fill("#q", "");
  await page.locator("#finish").click();
  await scan("results");
});

test("Results stays disabled until 5 picks", async ({ page }) => {
  await start(page);
  await pick(page, [0, 1, 2, 3]);
  await expect(page.locator("#finish")).toBeHidden();
  await goRow(page, 14);
  const next = page.locator("#next");
  await expect(next).toBeDisabled();
  await expect(next).toHaveText("Pick 1 more");
  await page.locator(".cell").nth(4).click();
  await expect(next).toBeEnabled();
  await expect(next).toHaveText("Results");
  await next.click();
  await expect(page.locator("#results")).toBeVisible();
});

test("shared view: own picks survive, button returns to own quiz", async ({ page }) => {
  await start(page);
  await pick(page, [10, 11, 12, 13, 14, 20]);                  // my own 6 picks, saved
  const mine = await page.evaluate(() => localStorage.getItem("gcq-picks"));
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");   // someone else's link
  await expect(page.locator("#sharedbar")).toBeVisible();
  await expect(page.locator("#quiz")).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("gcq-picks")), "shared view overwrote my picks").toBe(mine);
  await page.locator("#mine").click();
  await expect(page.locator("#start")).toBeVisible();
  expect(page.url()).not.toContain("#p=");
  await start(page);
  await expect(page.locator("#count")).toHaveText("6 of 225 played");
});

test("ties: picks spread evenly name no winner", async ({ page }) => {
  await start(page);
  await pick(page, [0, 16, 32, 48, 64]);                       // one per row and column
  await page.locator("#finish").click();
  await expect(page.locator("#verdict")).toContainText("bit of everything");
  await expect(page.locator("#blurb")).not.toContainText("sits in");
});

test("shared view speaks in third person", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");
  await expect(page.locator("#verdict")).toContainText("They're");
  await expect(page.locator("#results")).not.toContainText("You're");
  await expect(page.locator("#results")).not.toContainText("you played");
  await expect(page.locator("#copyrow")).toBeHidden();
});

test("phone stats sit 2x2; no purple, gradients or emoji in the styles", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");
  if (test.info().project.name === "phone") {
    const tops = await page.locator("#stats .stat").evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size, "stats should sit in 2 lines").toBe(2);
  }
  const css = await page.evaluate(() => [...document.styleSheets].flatMap(s => [...s.cssRules]).map(r => r.cssText).join("\n"));
  expect(css).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
  const hues = [...css.matchAll(/#([0-9a-f]{6})\b/gi)].map(m => {
    const [r, g, b] = [0, 2, 4].map(k => parseInt(m[1].slice(k, k + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.12) return null;                                  // grays
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return h * 60;
  }).filter(h => h !== null);
  expect(hues.filter(h => h > 250 && h < 330), "purple-ish colors").toEqual([]);
});

test("tap targets are at least 44px", async ({ page }) => {
  await start(page);
  await pick(page, [0, 1, 2, 3, 4]);
  await goRow(page, 0);
  await page.fill("#q", "souls");
  const boxes = await page.locator("button:visible, .cell, #q").evaluateAll(els => els.map(e => { const b = e.getBoundingClientRect(); return [e.id || e.className, Math.round(b.height), Math.round(b.width)]; }));
  expect(boxes.filter(([, h, w]) => h < 44 || w < 44), "small tap targets").toEqual([]);
});

test("light and dark screenshots", async ({ page }) => {
  for (const scheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("about:blank"); await page.goto(PAGE);
    await shot(page, `4-${scheme}-start`);
    await start(page);
    await pick(page, [0, 2, 3]);
    await goRow(page, 0);
    await shot(page, `4-${scheme}-row`);
    await page.goto("about:blank"); await page.goto(PAGE + "#p=Hw");
    await shot(page, `4-${scheme}-shared`);
  }
});
