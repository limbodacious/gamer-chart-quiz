// Playwright settings: runs tests/quiz.spec.js on a phone and a desktop screen.
// Locally it uses Microsoft Edge (already on the PC); on GitHub's servers it uses Playwright's Chromium.
const { defineConfig, devices } = require("@playwright/test");
const channel = process.env.CI ? undefined : "msedge";
module.exports = defineConfig({
  testDir: "tests",
  reporter: "list",
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], channel } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 }, channel } },
  ],
});
