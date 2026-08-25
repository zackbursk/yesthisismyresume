# linkedin-imessage-relay

Bridges one LinkedIn DM conversation to iMessage, in both directions:

```
girlfriend --[LinkedIn DM]--> LinkedIn account (browser automation)
                                      |
                                      v
                              relay.js (this app)
                                      |
                                      v
                          iMessage (AppleScript / chat.db)
                                      |
                                      v
                                     you
```

She only has LinkedIn, so that side is a headless browser logged into a
LinkedIn account, polling one conversation. Your side is a Mac running
Messages.app, controlled via AppleScript to send, and reading
`~/Library/Messages/chat.db` to see your replies.

## Read this before running it

LinkedIn does not offer a public API for personal messaging, so the only
way to automate it is browser automation of a real logged-in account,
which is against LinkedIn's Terms of Service and carries a real risk of
that account getting rate-limited, restricted, or banned. This code tries
to behave gently (slow polling, a saved login session instead of scripted
credentials, no bulk actions) but that risk isn't eliminable. Recommended:
run this from a LinkedIn account you're OK losing, or an account you'd
create for exactly this purpose (with your girlfriend messaging that
account, since she'll need to know it's the bot), not your primary
professional profile.

## Architecture / requirements

- **LinkedIn side**: works anywhere Node + Playwright's Chromium runs.
- **iMessage side**: only works on macOS, and needs a Mac that's on and
  logged into Messages most of the time. Two setups work:
  1. Your own Mac, your own Apple ID — but then "sending you an iMessage"
     means the Mac sends to your phone number from your own account
     talking to itself, which iMessage doesn't really support cleanly.
  2. **Recommended**: a second, dedicated Apple ID signed into Messages
     on a Mac (an old laptop, a Mac mini, a VM), which iMessages *your*
     personal number/Apple ID. That's the "bot" identity. This is what
     `IMESSAGE_USER_HANDLE` in the config refers to — your handle, as
     seen from the bot's Messages account.

If you don't have a spare Mac, this half can't run as-is; the LinkedIn
half can still run standalone (see `npm run debug:linkedin`) but nothing
will use it.

## Setup

1. **Install dependencies** (on the Mac that will run the iMessage side —
   `better-sqlite3` needs native compilation, which is easiest on the
   actual target machine):
   ```
   cd linkedin-imessage-relay
   npm install
   npx playwright install chromium
   ```

2. **macOS permissions**, in System Settings → Privacy & Security:
   - **Full Disk Access** for Terminal (or whatever runs `node`) — needed
     to read `chat.db`.
   - **Automation**: the first time `sendIMessage` runs, macOS will
     prompt to allow your terminal to control Messages.app. Allow it.

3. **Configure**:
   ```
   cp .env.example .env
   ```
   Fill in:
   - `LINKEDIN_CONVERSATION_URL` — open the DM thread with her on
     linkedin.com/messaging and copy the URL.
   - `IMESSAGE_USER_HANDLE` — your phone number or Apple ID email, exactly
     as it appears in the bot Apple ID's existing Messages thread with
     you (send yourself a test message first to create that thread).

4. **Log in to LinkedIn once**, interactively:
   ```
   npm run login
   ```
   A real browser window opens. Log in yourself (handling 2FA/captcha as
   normal), wait until you can see the inbox, then press Enter in the
   terminal. This saves cookies to `.state/linkedin-session.json`, which
   `relay.js` reuses — the relay never touches your LinkedIn password.

5. **Run it**:
   ```
   npm start
   ```
   Leave it running (e.g. under `pm2`, `launchd`, or a `screen`/`tmux`
   session) on the always-on Mac.

## When LinkedIn's UI changes and it stops working

LinkedIn's messaging DOM changes periodically, and `src/selectors.js` was
written without a live session to verify the current markup against — it's
a best guess at the CSS selectors LinkedIn currently uses. If the watcher
stops seeing her messages, or sending stops working:

```
npm run debug:linkedin
```

This dumps the live page to `.state/linkedin-debug.html` and a screenshot
to `.state/linkedin-debug.png`. Open the HTML, find the message list
container and message bubbles in devtools, and update the selectors in
`src/selectors.js` accordingly.

## Notes / limitations

- Only one conversation thread is bridged (set via
  `LINKEDIN_CONVERSATION_URL`); this isn't a general-purpose LinkedIn
  inbox bot.
- `.env` and `.state/` (session cookies, last-seen message markers, debug
  dumps) are gitignored — they contain credentialed session data and
  should never be committed.
- Message text stored in iMessage's `attributedBody` column (used for
  some rich messages instead of the plain `text` column) is extracted with
  a heuristic regex, not a real parser — occasionally a reply may fail to
  extract and get logged as skipped rather than relayed.
- Poll intervals default to 30s for LinkedIn and 5s for iMessage. The
  iMessage one is a cheap local DB read and can be lowered; don't lower
  the LinkedIn one much, it's the one with account-risk attached.
