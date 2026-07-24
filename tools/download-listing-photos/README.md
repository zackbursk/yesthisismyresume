# download-listing-photos

Paste in an Airbnb listing URL and download all of its listing photos to a local folder.

Use this on listings you have the rights to work with (e.g. your own clients' listings for producing their walkthrough video) — respect Airbnb's Terms of Service and don't use this against listings you don't have permission to access.

## Setup

```bash
cd tools/download-listing-photos
npm install
npx playwright install chromium   # only needed the first time
```

## Usage

```bash
node download.js "https://www.airbnb.com/rooms/12345678"
```

Or run it with no arguments and paste the URL when prompted:

```bash
node download.js
```

Photos are saved to `photos/<listing-title>-<listing-id>/001.jpg`, `002.jpg`, etc.

### Options

| Flag | Description |
|---|---|
| `--out <dir>` | Custom output directory |
| `--width <px>` | Requested image width, default `1600` |
| `--headed` | Show the browser instead of running headless (useful for debugging) |
| `--profile <dir>` | Reuse a persistent browser profile/session |

### If Airbnb blocks the request

Automated traffic can occasionally get a captcha or empty result. If that happens:

```bash
node download.js "<url>" --headed --profile ./.profile
```

This opens a real browser window using a saved profile folder. Solve anything Airbnb asks for once, and future runs with the same `--profile` folder will reuse that session.
