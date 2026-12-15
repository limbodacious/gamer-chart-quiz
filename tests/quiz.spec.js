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
    if (cur === 6 && await page.locator(".original-cell:not(.on)").count()) {
      await page.locator(".original-cell").click();
      await page.locator("#close").click();
    }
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
  await expect(page.locator("#start [data-chart], #start a[href*=chart]")).toHaveCount(0);
  await expect(page.locator(".mascot")).toBeVisible();
  await page.locator(".mascot").click();
  await expect(page.locator("#original")).toBeHidden();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  expect(await wide(), "start scrolls sideways").toBe(false);
  await shot(page, "1-start");
  await start(page);
  await expect(page.locator("#prog")).toHaveText("Row 1 / 15");
  await expect(page.locator("#rowname")).toHaveText("Artificial");
  await expect(page.locator(".cell")).toHaveCount(15);
  expect(await wide(), "quiz scrolls sideways").toBe(false);
  await expect(page.locator("#bar")).toHaveJSProperty("value", 1);
  if (test.info().project.name === "desktop") {
    const tiles = await page.locator("#tiles").boundingBox();
    const nav = await page.locator(".nav").boundingBox();
    expect(tiles.y + tiles.height, "last row should fit above navigation").toBeLessThanOrEqual(nav.y);
  }
  if (process.env.LIVE_IGDB_COVERS) {
    await page.locator(".cell img").evaluateAll(images => Promise.all(
      images.filter(image => image.getBoundingClientRect().top < innerHeight)
        .map(image => image.decode())));
    await expect.poll(() => page.locator('.cell[data-i="0"] img').evaluate(image => image.naturalWidth))
      .toBeGreaterThan(0);
  }
  await shot(page, "1-row");
});

test("the instruction, checkboxes and remaining picks follow the player's actions", async ({ page }, testInfo) => {
  await start(page);
  const verb = testInfo.project.name === "phone" ? "Tap" : "Click";
  await expect(page.locator("#task")).toHaveText(`${verb} the games you've played`, { useInnerText: true });
  await expect(page.locator("#hint")).toContainText(`${verb} again to undo`, { useInnerText: true });
  await expect(page.locator("#goal")).toHaveText("Pick 5 for results");
  await expect(page.locator("#next")).toHaveText("Skip row");
  const first = page.getByRole("checkbox", { name: /Dark Souls III/ });
  await expect(first).not.toBeChecked();
  const before = await first.boundingBox();
  await first.locator(".cv").click();
  await expect(first).toBeChecked();
  expect(await first.boundingBox()).toEqual(before);
  await expect(page.locator("#next")).toHaveText("Next row");
  await expect(page.locator("#goal")).toHaveText("Pick 4 more for results");
  await first.locator(".t").click();
  await expect(first).not.toBeChecked();
  await expect(page.locator("#goal")).toHaveText("Pick 5 for results");
  await page.locator("#next").click();
  await expect(page.locator("#task")).toBeFocused();
  await expect(page.locator("#count")).toHaveText("0 of 224 played");
});

test("jump, resume, edit, and cancel or confirm a reset", async ({ page }) => {
  await start(page);
  await expect(page.locator("#about summary")).toHaveCount(0);
  await expect(page.locator("#rowmean")).toBeVisible();
  await expect(page.locator("#rowmean")).toContainText("artificial difficulty");
  await page.locator("#jump").selectOption("2");
  await expect(page.locator("#rowmean")).toBeVisible();
  await expect(page.locator("#rowmean")).toContainText("marketing");
  await expect(page.locator("#prog")).toHaveText("Row 3 / 15");
  await pick(page, [30, 31, 32, 33, 34]);
  await page.reload();
  await expect(page.locator("#go-start")).toHaveText("Continue · Row 3");
  await start(page);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(5);
  await page.locator("#finish").click();
  await page.locator("#edit").click();
  await page.locator("#edit-rows").click();
  await expect(page.locator("#prog")).toHaveText("Row 3 / 15");
  await page.locator("#finish").click();
  page.once("dialog", dialog => dialog.dismiss());
  await page.locator("#clear").click();
  await expect(page.locator("#stats .n").first()).toHaveText("5");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#clear").click();
  await page.reload();
  await expect(page.locator("#go-start")).toHaveText("Start picking");
  await start(page);
  await expect(page.locator("#prog")).toHaveText("Row 1 / 15");
  await expect(page.locator("#count")).toHaveText("0 of 224 played");
});

test("keyboard search can dismiss or jump to a visible game without picking it", async ({ page }) => {
  await start(page);
  await page.fill("#q", "souls");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#hits button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#hits")).toBeHidden();
  await expect(page.locator("#q")).toBeFocused();
  await page.fill("#q", "superstar saga");
  await page.keyboard.press("Enter");
  const game = page.locator('.cell[data-i="39"]');
  await expect(game).toBeFocused();
  await expect(game).not.toBeChecked();
  await expect(game).toBeInViewport();
  await page.keyboard.press("Space");
  await expect(game).toBeChecked();
});

test("the bottom controls leave the last game reachable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await start(page);
  await pick(page, [0, 1, 2, 3, 4]);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await page.locator(".cell").last().boundingBox();
  const nav = await page.locator(".nav").boundingBox();
  const back = await page.locator("#back").boundingBox();
  const next = await page.locator("#next").boundingBox();
  expect(back.y).toBe(next.y);
  expect(next.x - back.x - back.width).toBeLessThan(24);
  expect(next.x).toBeGreaterThanOrEqual(back.x + back.width);
  expect(last.y + last.height).toBeLessThanOrEqual(nav.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator(".cell").last().click();
  await expect(page.locator("#goal")).toHaveText("6 played in this row");
});

test("Next and Back preserve the scroll position in rows and columns", async ({ page }, testInfo) => {
  await page.setViewportSize(testInfo.project.name === "phone"
    ? { width: 390, height: 650 } : { width: 1024, height: 510 });
  for (const mode of ["rows", "columns"]) {
    await page.locator("#" + mode).click();
    await start(page);
    const offset = await page.evaluate(() => {
      window.scrollTo(0, 125);
      return window.scrollY;
    });
    expect(offset).toBeGreaterThan(0);
    for (const [id, number] of [["next", 2], ["back", 1]]) {
      await page.locator("#" + id).click();
      await expect(page.locator("#bar")).toHaveJSProperty("value", number);
      expect(await page.evaluate(() => window.scrollY)).toBe(offset);
    }
    await page.locator("#back").click();
  }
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
  await expect(page.locator("#count")).toHaveText("6 of 224 played");
  await goRow(page, 0);
  await expect(page.locator(".cell").nth(0)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".cell").nth(3)).toHaveAttribute("aria-checked", "false");
  await page.locator("#finish").click();
  await expect(page.locator("#verdict")).toContainText("gamer");
  await expect(page.locator("#matrix button.on")).toHaveCount(6);
  await expect(page.locator("#mini span")).toHaveCount(225);
  await expect(page.locator("#mini span.on")).toHaveCount(6);
  await expect(page.locator("#mini span").nth(100)).toHaveClass(/\bon\b/);
  const stats = await page.locator("#stats").boundingBox();
  const grid = await page.locator("#mini").boundingBox();
  expect(grid.y).toBeLessThan(stats.y + stats.height);
  expect(grid.y + grid.height).toBeGreaterThan(stats.y);
  await expect(page.locator('#blurb [data-axis="row"]')).toHaveAttribute("data-result", "Artificial");
  await expect(page.locator('#blurb [data-axis="column"]')).toHaveAttribute("data-result", "Soul");
  await shot(page, "2-results");
  await page.locator("#edit").click();
  await page.locator("#edit-columns").click();
  await expect(page.locator("#prog")).toHaveText("Column 1 / 15");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await page.locator(".cell").nth(0).click();
  await expect(page.locator("#count")).toHaveText("5 of 224 played");
  await page.locator("#finish").click();
  await expect(page.locator("#mini span.on")).toHaveCount(5);
  await expect(page.locator("#mini span").first()).not.toHaveClass(/\bon\b/);
  await page.locator("#edit").click();
  await page.locator("#edit-rows").click();
  await expect(page.locator("#prog")).toHaveText("Row 1 / 15");
  await expect(page.locator(".cell").first()).not.toBeChecked();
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
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route(cover, async route => {
    await pending;
    await route.fulfill({ contentType: "image/png", body: COVER_IMAGE });
  });
  await start(page);
  const first = page.locator('.cell[data-i="0"]');
  await expect(first.locator(".frame.loading")).toBeVisible();
  await expect(first.locator(".frame")).toHaveCSS("animation-name", "none");
  await expect(first.locator(".crop")).toHaveCount(0);
  release();
  await expect(first.locator("img")).toHaveJSProperty("naturalWidth", 1);
  await expect(first.locator(".frame.loading")).toHaveCount(0);
  await expect(page.locator('.cell[data-i="4"] img')).toBeVisible();

  await page.unroute(cover);
  await page.route(cover, route => route.fulfill({ contentType: "image/jpeg", body: "" }));
  await page.reload();
  await start(page);
  await expect(first.locator("img")).toHaveCount(0);
  await expect(first.locator(".crop")).toBeVisible();
  await expect(first.locator(".frame.loading")).toHaveCount(0);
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
  await expect(page.locator("#matrix button.on")).toHaveCount(5);
  for (const i of [0, 1, 2, 3, 4]) await expect(page.locator("#matrix button").nth(i)).toHaveClass("on");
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
  await expect(page.locator("#count")).toHaveText("1 of 224 played");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => document.activeElement.dataset.i)).toBe("1");
  await page.keyboard.press("Enter");
  await expect(page.locator("#count")).toHaveText("2 of 224 played");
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
  await page.locator("#jump").selectOption("5");
  await page.locator(".original-cell").click();
  await scan("original");
  await page.locator("#close").click();
  await page.locator("#jump").selectOption("0");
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
  await expect(page.locator("#count")).toHaveText("6 of 224 played");
});

test("ties: picks spread evenly name no winner", async ({ page }) => {
  await start(page);
  await pick(page, [0, 16, 32, 48, 64]);                       // one per row and column
  await page.locator("#finish").click();
  await expect(page.locator("#verdict")).toContainText("bit of everything");
  await expect(page.locator('#blurb span[data-result="tie"]')).toHaveCount(2);
  await expect(page.locator("#blurb")).not.toContainText("sits in");
});

test("each row and column gets its own third-person reaction in shared results", async ({ page }) => {
  const lines = await page.evaluate(() => {
    // Five picks in a cross give each label a clear win in turn.
    shared = true;
    const output = [];
    for (let i = 0; i <= 15; i++) {
      picked.fill(0);
      if (i === 15) {
        for (let j = 0; j < 5; j++) picked[16 * j] = 1;
      } else {
        for (let j = 0; j < 3; j++) {
          picked[i * 15 + (i + j) % 15] = 1;
          picked[(i + j) % 15 * 15 + i] = 1;
        }
      }
      results();
      for (const [axis, label] of [["row", ROWS[i]], ["column", COLS[i]]]) {
        const line = document.querySelector(`#blurb span[data-axis="${axis}"]`);
        if (line.dataset.result !== (label || "tie")) throw Error(axis + " " + label);
        output.push(line.textContent);
      }
    }
    return output;
  });
  expect(new Set(lines).size).toBe(32);
  for (const line of lines) {
    expect(line.length).toBeGreaterThan(15);
    expect(line).not.toMatch(/\b(you|your|undefined)\b/i);
  }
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
  expect(css).not.toMatch(/gradient|text-shadow|drop-shadow/);
  const shadows = await page.evaluate(() => [...document.styleSheets].flatMap(s => [...s.cssRules])
    .filter(rule => rule.style?.boxShadow).map(rule => rule.selectorText));
  for (const selector of shadows) expect(selector).toContain(".required");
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

test("columns preserve cell numbers, search, progress and saved picks", async ({ page }) => {
  await page.locator("#columns").click();
  await start(page);
  await expect(page.locator("#prog")).toHaveText("Column 1 / 15");
  await expect(page.locator("#rowname")).toHaveText("Soul");
  await expect(page.locator("#rowmean")).toBeVisible();
  await expect(page.locator("#next")).toHaveText("Skip column");
  const seen = [];
  for (let col = 0; col < 15; col++) {
    await page.locator("#jump").selectOption(String(col));
    const ids = await page.locator(".cell").evaluateAll(els => els.map(e => +e.dataset.i));
    expect(ids).toEqual(Array.from({length: 15}, (_, r) => r * 15 + col));
    seen.push(...ids);
  }
  expect(new Set(seen).size).toBe(225);
  await page.locator("#next").click();
  await expect(page.locator(".original-cell")).toBeFocused();
  await page.locator(".original-cell").click();
  await page.locator("#close").click();
  await expect(page.locator("#next")).toBeDisabled();
  await page.fill("#q", "sexchess");
  await page.keyboard.press("Enter");
  await expect(page.locator("#prog")).toHaveText("Column 5 / 15");
  await expect(page.locator("#rowname")).toHaveText("Spicy");
  await page.keyboard.press("Space");
  await expect(page.locator("#next")).toHaveText("Next column");
  await page.reload();
  await expect(page.locator("#go-start")).toHaveText("Continue · Column 5");
  await start(page);
  await expect(page.locator('.cell[data-i="4"]')).toBeChecked();
  await page.locator("#next").click();
  await expect(page.locator("#prog")).toHaveText("Column 6 / 15");
  await page.locator("#jump").selectOption("0");
  await page.locator("#back").click();
  await page.locator("#rows").click();
  await start(page);
  await expect(page.locator('.cell[data-i="4"]')).toBeChecked();
});

test("the chart must be opened once and stays checked without scoring", async ({ page }) => {
  await start(page);
  await page.locator("#jump").selectOption("5");
  await expect(page.getByRole("checkbox")).toHaveCount(14);
  const chart = page.locator('.cell[data-i="89"]');
  await expect(page.locator("#next")).toHaveText("Find chart");
  await page.locator("#next").click();
  await expect(page.locator("#prog")).toHaveText("Row 6 / 15");
  await expect(chart).toHaveClass(/\brequired\b/);
  await expect(chart).not.toHaveCSS("box-shadow", "none");
  await expect(chart).toBeInViewport();
  await page.locator("#jump").selectOption("8");
  await expect(page.locator("#jump")).toHaveValue("5");
  await page.fill("#q", "Dark Souls III");
  await page.keyboard.press("Enter");
  await expect(chart).toBeFocused();
  await expect(page.locator("#prog")).toHaveText("Row 6 / 15");
  await chart.click();
  await expect(page.locator("#original")).toBeVisible();
  await expect(page.locator("#sheet img")).toHaveJSProperty("naturalWidth", 2147);
  await expect(page.locator("#sheet img")).toHaveJSProperty("naturalHeight", 1682);
  await page.locator("#zoom").click();
  await expect(page.locator("#sheet img")).toHaveCSS("width", "2147px");
  await page.keyboard.press("Escape");
  await expect(chart).toBeFocused();
  await expect(chart).toHaveClass(/\bon\b/);
  await expect(chart).not.toHaveClass(/\brequired\b/);
  await expect(page.locator("#next")).toHaveText("Skip row");
  await page.keyboard.press("Enter");
  await expect(page.locator("#zoom")).toHaveText("Actual size");
  await page.locator("#close").click();
  await expect(chart).toHaveClass(/\bon\b/);
  await expect(page.locator("#count")).toHaveText("0 of 224 played");
  await page.fill("#q", "chart in miniature");
  await expect(page.locator("#hits")).toContainText("No game");
  await page.locator("#next").click();
  await expect(page.locator("#prog")).toHaveText("Row 7 / 15");
  await page.reload();
  await start(page);
  await page.locator("#jump").selectOption("5");
  await expect(chart).toHaveClass(/\bon\b/);
});

test("the last column cannot go to results until the chart has been opened", async ({ page }) => {
  await page.locator("#columns").click();
  await start(page);
  for (let i = 0; i < 5; i++) await page.locator(".cell").nth(i).click();
  await page.locator("#jump").selectOption("14");
  await page.locator("#next").click();
  await expect(page.locator("#results")).toBeHidden();
  await expect(page.locator(".original-cell")).toHaveClass(/\brequired\b/);
  await page.locator(".original-cell").click();
  await page.locator("#close").click();
  await page.locator("#next").click();
  await expect(page.locator("#stats .n").first()).toHaveText("5");
  await expect(page.locator("#mini span").nth(89)).not.toHaveClass(/\bon\b/);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#clear").click();
  await start(page);
  await page.locator("#jump").selectOption("5");
  await expect(page.locator(".original-cell")).not.toHaveClass(/\bon\b/);
});

test("results explore all cells, use 14-game axes and ignore a legacy chart pick", async ({ page }) => {
  const bits = Buffer.alloc(29);
  bits[0] = 31;
  bits[11] = 2; // Index 89 used to count as a pick.
  await page.goto("about:blank");
  await page.goto(PAGE + "#p=" + bits.toString("base64url"));
  await expect(page.locator("#stats .n").first()).toHaveText("5");
  await expect(page.locator("#rowbars .val").nth(5)).toHaveText("0 / 14");
  await expect(page.locator("#colbars .val").last()).toHaveText("0 / 14");
  const cells = page.locator("#matrix button");
  await expect(cells).toHaveCount(225);
  await expect(page.locator("#matrix button.on")).toHaveCount(5);
  await expect(page.locator("#matrix th[scope=col]").first()).toHaveCSS("writing-mode", "horizontal-tb");
  if (test.info().project.name === "desktop") {
    expect((await page.locator("#board").boundingBox()).width).toBeGreaterThan(1000);
    await page.locator("#fit").click();
    await expect(cells.last()).toBeInViewport({ratio: 1});
    await expect(cells.first()).toBeInViewport({ratio: 1});
    await page.locator("#fit").click();
  }
  await page.locator("#explorer").evaluate(el => el.scrollIntoView());
  await cells.nth(4).hover();
  await expect(page.locator("#name")).toHaveText("Sex Chess");
  await expect(page.locator("#metadata")).toContainText("2022 · Strategy");
  await expect(page.locator("#igdb")).toHaveAttribute("href", /games\/sex-chess$/);
  await expect(page.locator("#preview img")).toHaveAttribute("src", /co5kxu.jpg$/);
  await cells.nth(4).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#position")).toHaveText("Fake × Spicy · Unplayed");
  await cells.nth(89).click();
  await page.locator("#close").click();
  for (const [i, title] of [[43, "Onirism"], [119, "MyHouse.wad"], [103, "Youmaen"], [130, "Rondo Duo"], [208, "Bernd"]]) {
    const b = cells.nth(i);
    if (test.info().project.name === "phone") await b.tap();
    else await b.click();
    await expect(page.locator("#name")).toContainText(title);
    await expect(page.locator("#metadata")).toContainText(/\d{4} ·/);
    if ([103, 130, 208].includes(i)) {
      await expect(page.locator("#igdb")).toBeHidden();
      await expect(page.locator("#preview .crop, #preview img.inset")).toBeVisible();
    } else await expect(page.locator("#igdb")).toBeVisible();
  }
  await expect(page.locator("#matrix button.on")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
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
