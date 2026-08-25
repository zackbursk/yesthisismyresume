const fs = require('fs');
const path = require('path');

const DEFAULT_STATE = {
  // ids of LinkedIn messages already relayed to iMessage, newest-last, capped.
  linkedinSeenIds: [],
  // ROWID of the last iMessage row already relayed to LinkedIn.
  imessageLastRowId: 0,
};

const MAX_SEEN_IDS = 500;

class StateStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.state = this._load();
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      return { ...DEFAULT_STATE, ...JSON.parse(raw) };
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn(`[state] failed to read ${this.filePath}, starting fresh: ${err.message}`);
      }
      return { ...DEFAULT_STATE };
    }
  }

  save() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmpPath, this.filePath);
  }

  hasSeenLinkedinId(id) {
    return this.state.linkedinSeenIds.includes(id);
  }

  markLinkedinSeen(id) {
    this.state.linkedinSeenIds.push(id);
    if (this.state.linkedinSeenIds.length > MAX_SEEN_IDS) {
      this.state.linkedinSeenIds = this.state.linkedinSeenIds.slice(-MAX_SEEN_IDS);
    }
    this.save();
  }

  get imessageLastRowId() {
    return this.state.imessageLastRowId;
  }

  setImessageLastRowId(rowId) {
    this.state.imessageLastRowId = rowId;
    this.save();
  }
}

module.exports = { StateStore };
