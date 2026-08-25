const path = require('path');
const os = require('os');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var ${name}. Copy .env.example to .env and fill it in.`);
  }
  return value;
}

function expandHome(p) {
  if (p && p.startsWith('~')) {
    return path.join(os.homedir(), p.slice(1));
  }
  return p;
}

module.exports = {
  linkedin: {
    conversationUrl: required('LINKEDIN_CONVERSATION_URL'),
    storageStatePath: path.resolve(process.env.LINKEDIN_STORAGE_STATE || './.state/linkedin-session.json'),
    pollMs: Number(process.env.LINKEDIN_POLL_MS || 30000),
  },
  imessage: {
    userHandle: process.env.IMESSAGE_USER_HANDLE || '',
    chatDbPath: expandHome(process.env.IMESSAGE_CHAT_DB || '~/Library/Messages/chat.db'),
    pollMs: Number(process.env.IMESSAGE_POLL_MS || 5000),
  },
  messageLabel: process.env.MESSAGE_LABEL || 'LinkedIn',
  stateFile: path.resolve(process.env.STATE_FILE || './.state/state.json'),
};
