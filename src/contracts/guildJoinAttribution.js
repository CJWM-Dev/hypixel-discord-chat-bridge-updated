// Remembers who let a player into the guild through the bot (the /invite command or the
// "Accept Request" button), so the join log can say who it was when the player actually joins.
// Kept in data/ so pending invites survive a bot restart.

const { existsSync, readFileSync, writeFileSync, mkdirSync } = require("fs");

const FILE = "data/pendingGuildJoins.json";
// Offline invites only start their 5-minute timer once the player logs on, so keep entries a while.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function load() {
  try {
    return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
  } catch {
    return {};
  }
}

function save(entries) {
  try {
    mkdirSync("data", { recursive: true });
    writeFileSync(FILE, JSON.stringify(entries, null, 2));
  } catch (error) {
    console.error(`Unable to save pending guild joins: ${error.message}`);
  }
}

function prune(entries) {
  const now = Date.now();
  for (const [name, entry] of Object.entries(entries)) {
    if (now - entry.at > MAX_AGE_MS) delete entries[name];
  }

  return entries;
}

/**
 * @param {string} username - Minecraft username being invited or accepted.
 * @param {{ discordId: string, discordName: string, method: string }} by
 */
function recordGuildJoinSource(username, { discordId, discordName, method }) {
  if (!username) return;
  const entries = prune(load());
  entries[username.toLowerCase()] = { discordId, discordName, method, at: Date.now() };
  save(entries);
}

/** Returns (and forgets) who let this player in, or null if it wasn't done through the bot. */
function takeGuildJoinSource(username) {
  if (!username) return null;
  const entries = prune(load());
  const key = username.toLowerCase();
  const entry = entries[key] ?? null;
  if (entry) {
    delete entries[key];
    save(entries);
  }

  return entry;
}

module.exports = { recordGuildJoinSource, takeGuildJoinSource };
