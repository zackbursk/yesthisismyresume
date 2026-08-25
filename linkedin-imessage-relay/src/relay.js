const config = require('./config');
const { StateStore } = require('./state');
const { LinkedinClient, SessionExpiredError } = require('./linkedin');
const { sendIMessage, IMessageWatcher } = require('./imessage');

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

async function linkedinToImessageLoop(linkedin, state) {
  try {
    const newMessages = await linkedin.pollNewMessages(state);
    for (const msg of newMessages) {
      log(`[linkedin -> imessage] "${msg.text}"`);
      const prefixed = `${config.messageLabel}: ${msg.text}`;
      await sendIMessage(config.imessage.userHandle, prefixed);
      state.markLinkedinSeen(msg.id);
    }
  } catch (err) {
    if (err instanceof SessionExpiredError) {
      log('[linkedin] ERROR:', err.message);
      log('[linkedin] pausing LinkedIn polling until session is refreshed. Run `npm run login`, then restart.');
      throw err;
    }
    log('[linkedin] poll failed:', err.message);
  }
}

function imessageToLinkedinLoop(imessageWatcher, linkedin, state) {
  try {
    const newMessages = imessageWatcher.pollNewMessages(state);
    for (const msg of newMessages) {
      log(`[imessage -> linkedin] "${msg.text}"`);
      linkedin
        .sendMessage(msg.text)
        .catch((err) => log('[linkedin] send failed:', err.message));
      state.setImessageLastRowId(msg.rowId);
    }
  } catch (err) {
    log('[imessage] poll failed:', err.message);
  }
}

async function main() {
  if (process.platform !== 'darwin') {
    log(
      'WARNING: not running on macOS. The iMessage side (sending and reading) will not work here. ' +
        'This process is only useful for exercising the LinkedIn side, e.g. via debug:linkedin.'
    );
  }

  const state = new StateStore(config.stateFile);

  const linkedin = new LinkedinClient(config.linkedin);
  await linkedin.start();
  log('LinkedIn client ready, watching', config.linkedin.conversationUrl);

  let imessageWatcher = null;
  if (process.platform === 'darwin') {
    imessageWatcher = new IMessageWatcher(config);
    log('iMessage watcher ready, watching for replies from', config.imessage.userHandle);
  }

  const linkedinTimer = setInterval(() => {
    linkedinToImessageLoop(linkedin, state).catch(async (err) => {
      if (err instanceof SessionExpiredError) {
        clearInterval(linkedinTimer);
        await linkedin.stop();
        process.exit(1);
      }
    });
  }, config.linkedin.pollMs);

  let imessageTimer = null;
  if (imessageWatcher) {
    imessageTimer = setInterval(() => {
      imessageToLinkedinLoop(imessageWatcher, linkedin, state);
    }, config.imessage.pollMs);
  }

  async function shutdown() {
    log('shutting down...');
    clearInterval(linkedinTimer);
    if (imessageTimer) clearInterval(imessageTimer);
    if (imessageWatcher) imessageWatcher.close();
    await linkedin.stop();
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
