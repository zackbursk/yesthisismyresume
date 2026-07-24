// Paste an Airbnb listing URL and download all of its listing photos.
//
// Usage:
//   node download.js "https://www.airbnb.com/rooms/12345678"
//   node download.js                # prompts for the URL interactively
//
// Flags:
//   --out <dir>       output directory (default: ./photos/<listing-id>)
//   --width <px>       requested image width, e.g. 1600 (default: 1600)
//   --headed           show the browser window instead of running headless
//   --profile <dir>    reuse a persistent browser profile (cookies/login),
//                       useful if Airbnb shows a captcha on first run

import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--headed") {
      args.headed = true;
    } else if (arg === "--out") {
      args.out = argv[++i];
    } else if (arg === "--width") {
      args.width = Number(argv[++i]);
    } else if (arg === "--profile") {
      args.profile = argv[++i];
    } else {
      args._.push(arg);
    }
  }
  return args;
}

function extractListingId(url) {
  const match = url.match(/\/rooms\/(\d+)/);
  if (!match) {
    throw new Error(`Couldn't find a listing ID in that URL: ${url}`);
  }
  return match[1];
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function normalizePhotoUrl(rawUrl, width) {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.includes("muscache.com")) return null;
    parsed.searchParams.set("im_w", String(width));
    return parsed;
  } catch {
    return null;
  }
}

async function autoScroll(page) {
  let previousHeight = 0;
  for (let i = 0; i < 12; i++) {
    const height = await page.evaluate(() => document.body.scrollHeight);
    if (height === previousHeight) break;
    previousHeight = height;
    await page.evaluate((y) => window.scrollTo(0, y), height);
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function dismissBanners(page) {
  const labels = ["Accept", "Accept all", "I understand", "Got it"];
  for (const label of labels) {
    try {
      const button = page.getByRole("button", { name: label, exact: false });
      if (await button.first().isVisible({ timeout: 1000 })) {
        await button.first().click({ timeout: 1000 });
      }
    } catch {
      // no banner to dismiss — fine
    }
  }
}

async function collectPhotoUrls(page, width) {
  const rawUrls = await page.evaluate(() => {
    const found = new Set();
    document.querySelectorAll("img").forEach((img) => {
      if (img.src) found.add(img.src);
      if (img.srcset) {
        img.srcset.split(",").forEach((part) => {
          const url = part.trim().split(" ")[0];
          if (url) found.add(url);
        });
      }
    });
    return Array.from(found);
  });

  const byPath = new Map();
  for (const raw of rawUrls) {
    const normalized = normalizePhotoUrl(raw, width);
    if (normalized) byPath.set(normalized.pathname, normalized.toString());
  }
  return Array.from(byPath.values());
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

function extensionFromUrl(url) {
  const match = new URL(url).pathname.match(/\.(jpe?g|png|webp)$/i);
  return match ? match[0] : ".jpg";
}

async function downloadPhoto(url, filepath) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  await writeFile(filepath, buffer);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  let listingUrl = args._[0];
  if (!listingUrl) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    listingUrl = await rl.question("Paste the Airbnb listing URL: ");
    rl.close();
  }
  listingUrl = listingUrl.trim();

  const listingId = extractListingId(listingUrl);
  const width = args.width || 1600;

  const browser = args.profile
    ? null
    : await chromium.launch({ headless: !args.headed });
  const context = args.profile
    ? await chromium.launchPersistentContext(args.profile, {
        headless: !args.headed,
        userAgent: USER_AGENT,
        viewport: { width: 1440, height: 1000 },
      })
    : await browser.newContext({
        userAgent: USER_AGENT,
        viewport: { width: 1440, height: 1000 },
      });

  const page = await context.newPage();

  console.log(`Loading listing ${listingId}...`);
  await page.goto(`https://www.airbnb.com/rooms/${listingId}`, {
    waitUntil: "domcontentloaded",
  });
  await dismissBanners(page);

  const title = await page.title().catch(() => "");
  const outDir = args.out
    ? path.resolve(args.out)
    : path.resolve(
        "photos",
        slugify(title) ? `${slugify(title)}-${listingId}` : listingId
      );

  console.log("Opening the full photo tour...");
  await page.goto(`https://www.airbnb.com/rooms/${listingId}/photos`, {
    waitUntil: "domcontentloaded",
  });
  await dismissBanners(page);
  await page.waitForTimeout(1500);
  await autoScroll(page);

  const photoUrls = await collectPhotoUrls(page, width);

  await context.close();
  if (browser) await browser.close();

  if (photoUrls.length === 0) {
    console.error(
      "No photos found. Airbnb may have blocked automated access — " +
        "try again with --headed (and --profile <dir> to reuse a logged-in session)."
    );
    process.exit(1);
  }

  await mkdir(outDir, { recursive: true });

  console.log(`Downloading ${photoUrls.length} photos to ${outDir}...`);
  let done = 0;
  await mapLimit(photoUrls, 5, async (url, i) => {
    const filename = `${String(i + 1).padStart(3, "0")}${extensionFromUrl(url)}`;
    await downloadPhoto(url, path.join(outDir, filename));
    done++;
    process.stdout.write(`\r${done}/${photoUrls.length}`);
  });
  console.log(`\nDone. Saved to ${outDir}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
