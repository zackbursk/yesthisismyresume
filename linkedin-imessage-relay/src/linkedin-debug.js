// Dumps the live conversation DOM and a screenshot so you can recalibrate
// src/selectors.js when LinkedIn changes its markup and the watcher stops
// picking up messages.
const fs = require('fs');
const { chromium } = require('playwright');
const config = require('./config');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ storageState: config.linkedin.storageStatePath });
  const page = await context.newPage();
  await page.goto(config.linkedin.conversationUrl, { waitUntil: 'networkidle' });

  const html = await page.content();
  fs.writeFileSync('./.state/linkedin-debug.html', html);
  await page.screenshot({ path: './.state/linkedin-debug.png', fullPage: true });

  console.log('Wrote .state/linkedin-debug.html and .state/linkedin-debug.png');
  console.log('Search the HTML for the message list container and update src/selectors.js.');

  await browser.close();
})();
