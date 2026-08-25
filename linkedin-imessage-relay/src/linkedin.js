const fs = require('fs');
const { chromium } = require('playwright');
const selectors = require('./selectors');

class SessionExpiredError extends Error {}

class LinkedinClient {
  constructor(config) {
    this.config = config;
    this.browser = null;
    this.page = null;
  }

  async start() {
    if (!fs.existsSync(this.config.storageStatePath)) {
      throw new Error(
        `No saved LinkedIn session at ${this.config.storageStatePath}. Run \`npm run login\` first.`
      );
    }
    this.browser = await chromium.launch({ headless: true });
    const context = await this.browser.newContext({
      storageState: this.config.storageStatePath,
    });
    this.page = await context.newPage();
    await this.page.goto(this.config.conversationUrl, { waitUntil: 'domcontentloaded' });
    await this._assertLoggedIn();
  }

  async stop() {
    if (this.browser) await this.browser.close();
  }

  async _assertLoggedIn() {
    const loggedOut = await this.page.locator(selectors.loginForm).count();
    if (loggedOut > 0) {
      throw new SessionExpiredError(
        'LinkedIn session expired or was signed out. Run `npm run login` again.'
      );
    }
  }

  /**
   * Returns messages currently visible in the thread, oldest first, as
   * { id, from: 'other'|'me', text }.
   */
  async readVisibleMessages() {
    await this._assertLoggedIn();
    return this.page.evaluate((sel) => {
      const items = Array.from(document.querySelectorAll(sel.messageItem));
      return items.map((el, index) => {
        const bodyEl = el.querySelector(sel.messageBody);
        const text = (bodyEl ? bodyEl.textContent : el.textContent || '').trim();
        const isOther = el.classList.contains(sel.otherPersonClass);
        const urn = el.getAttribute('data-event-urn');
        return {
          id: urn || `idx-${index}-${text.slice(0, 40)}`,
          from: isOther ? 'other' : 'me',
          text,
        };
      });
    }, selectors);
  }

  /**
   * Polls once; returns new messages from the other person not yet marked
   * seen in `state`, oldest first. Caller is responsible for marking them
   * seen once handled.
   */
  async pollNewMessages(state) {
    const messages = await this.readVisibleMessages();
    return messages.filter(
      (m) => m.from === 'other' && m.text && !state.hasSeenLinkedinId(m.id)
    );
  }

  async sendMessage(text) {
    await this._assertLoggedIn();
    const input = this.page.locator(selectors.messageInput).first();
    await input.click();
    await input.fill('');
    await input.type(text, { delay: 15 });
    const sendBtn = this.page.locator(selectors.sendButton).first();
    await sendBtn.click();
  }
}

module.exports = { LinkedinClient, SessionExpiredError };
