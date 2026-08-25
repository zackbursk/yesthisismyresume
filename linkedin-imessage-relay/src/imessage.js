const path = require('path');
const { execFile } = require('child_process');

const SEND_SCRIPT = path.join(__dirname, 'send-imessage.applescript');

function assertMacOS() {
  if (process.platform !== 'darwin') {
    throw new Error('iMessage sending/reading only works on macOS.');
  }
}

function sendIMessage(target, text) {
  assertMacOS();
  return new Promise((resolve, reject) => {
    // Args are passed as argv, never interpolated into the script text,
    // so message content can't break out into AppleScript.
    execFile('osascript', [SEND_SCRIPT, target, text], (err, stdout, stderr) => {
      if (err) {
        reject(new Error(`iMessage send failed: ${stderr || err.message}`));
        return;
      }
      resolve();
    });
  });
}

// Best-effort extraction of message text from the `attributedBody` BLOB.
// Recent macOS versions sometimes store the text only inside an archived
// NSAttributedString here instead of the plain `text` column. This is a
// heuristic (not a real typedstream/binary-plist parser) and can fail on
// unusual message content -- if it returns null the message is skipped
// with a warning rather than relayed as garbage.
const PRINTABLE_RUN = new RegExp('[' + '\\x20-\\x7E' + '\\u00A0-\\uFFFF' + ']{2,}');

function extractTextFromAttributedBody(buffer) {
  if (!buffer) return null;
  const marker = Buffer.from('NSString');
  const idx = buffer.indexOf(marker);
  if (idx === -1) return null;
  const rest = buffer.slice(idx + marker.length).toString('utf8');
  const match = rest.match(PRINTABLE_RUN);
  return match ? match[0].trim() : null;
}

class IMessageWatcher {
  constructor(config) {
    assertMacOS();
    this.config = config;
    // Lazily required so this module can still be `require`d (e.g. for
    // sendIMessage / tests) on non-macOS without needing the native
    // sqlite bindings to load.
    const Database = require('better-sqlite3');
    this.db = new Database(config.imessage.chatDbPath, { readonly: true, fileMustExist: true });
  }

  close() {
    this.db.close();
  }

  /**
   * Returns new messages from config.imessage.userHandle since
   * state.imessageLastRowId, oldest first, as { rowId, text }. Caller is
   * responsible for advancing state once handled.
   */
  pollNewMessages(state) {
    const rows = this.db
      .prepare(
        `SELECT message.ROWID as rowId, message.text as text, message.attributedBody as attributedBody
         FROM message
         LEFT JOIN handle ON message.handle_id = handle.ROWID
         WHERE message.ROWID > ?
           AND message.is_from_me = 0
           AND handle.id = ?
         ORDER BY message.ROWID ASC`
      )
      .all(state.imessageLastRowId, this.config.imessage.userHandle);

    const results = [];
    for (const row of rows) {
      const text = row.text || extractTextFromAttributedBody(row.attributedBody);
      if (text) {
        results.push({ rowId: row.rowId, text });
      } else {
        console.warn(`[imessage] could not extract text for message ROWID ${row.rowId}, skipping`);
      }
    }
    return results;
  }
}

module.exports = { sendIMessage, IMessageWatcher };
