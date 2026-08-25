// One-time interactive login. Opens a real, visible browser window so you
// log in yourself (handling 2FA/captcha as normal), then saves the
// resulting session cookies to disk. The relay then reuses that saved
// session instead of ever touching your password — scripted
// username/password login is what tends to trip LinkedIn's bot detection.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const config = require('./config');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('https://www.linkedin.com/login');

  console.log('A browser window has opened. Log in to LinkedIn there.');
  console.log(`Once you can see your inbox / the conversation, come back here and press Enter.`);
  await new Promise((resolve) => {
    process.stdin.once('data', resolve);
  });

  const dir = path.dirname(config.linkedin.storageStatePath);
  fs.mkdirSync(dir, { recursive: true });
  await context.storageState({ path: config.linkedin.storageStatePath });
  console.log(`Session saved to ${config.linkedin.storageStatePath}`);

  await browser.close();
  process.exit(0);
})();
