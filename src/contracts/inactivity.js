// Shared access to data/inactivity.json: { [uuid]: { id, reason, expire, addedBy? } }
// `expire` is a unix timestamp in seconds, or null for a notice that never expires (staff-added only).

const { existsSync, readFileSync, writeFileSync } = require("fs");

const FILE = "data/inactivity.json";

function loadInactivity() {
  if (!existsSync(FILE)) return {};

  const data = JSON.parse(readFileSync(FILE, "utf8"));
  if (!data || typeof data !== "object") {
    throw new Error("The inactivity data file is malformed. Please contact an administrator.");
  }

  return data;
}

function saveInactivity(inactivity) {
  writeFileSync(FILE, JSON.stringify(inactivity, null, 2));
}

function isIndefinite(entry) {
  return entry?.expire === null;
}

/** @param {number} [now] unix seconds */
function isNoticeActive(entry, now = Math.floor(Date.now() / 1000)) {
  return Boolean(entry) && (isIndefinite(entry) || now < Number(entry.expire));
}

/** Notices that are still in effect, keyed by uuid. */
function getActiveInactivity(now) {
  return Object.fromEntries(Object.entries(loadInactivity()).filter(([, entry]) => isNoticeActive(entry, now)));
}

function removeExpiredInactivity(now = Math.floor(Date.now() / 1000)) {
  const inactivity = loadInactivity();
  for (const [uuid, entry] of Object.entries(inactivity)) {
    if (!isNoticeActive(entry, now)) delete inactivity[uuid];
  }
  saveInactivity(inactivity);
}

/** "until <t:..:F> (<t:..:R>)" or "indefinitely", for Discord messages. */
function describeExpiry(entry) {
  return isIndefinite(entry) ? "indefinitely" : `until <t:${entry.expire}:F> (<t:${entry.expire}:R>)`;
}

module.exports = { loadInactivity, saveInactivity, isIndefinite, isNoticeActive, getActiveInactivity, removeExpiredInactivity, describeExpiry };
