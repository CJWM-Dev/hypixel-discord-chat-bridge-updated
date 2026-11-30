// Reads Hypixel's guild audit log (/g log) to find who let a player into the guild when it was done
// in-game rather than through the bot. The log arrives as one multi-line chat message, newest first:
//   -----------------------------------------------------
//                        Guild Log (Page 1 of 95) >>
//   Nov 29 2026 23:02 GMT: CharlesMa529 joined
//   Nov 29 2026 22:17 GMT: ThyRandomOne invited CharlesMa529
//   Nov 29 2026 22:13 GMT: CharlesMa529 left
//   -----------------------------------------------------

const LOG_HEADER = /Guild Log \(Page \d+/i;
const LOG_LINE = /^(?<time>[A-Z][a-z]{2} \d{1,2} \d{4} \d{2}:\d{2} [A-Z]+): (?<actor>[A-Za-z0-9_]{1,16}) (?<action>.+)$/;
const TIMEOUT_MS = 5000;

function stripFormatting(text) {
  return text.replace(/§[0-9a-fk-or]/gi, "");
}

/** Parses the text of a /g log page into entries, newest first. */
function parseGuildLog(text) {
  return stripFormatting(text)
    .split("\n")
    .map((line) => line.trim().match(LOG_LINE)?.groups)
    .filter(Boolean)
    .map(({ time, actor, action }) => ({ time, actor, action: action.trim() }));
}

/**
 * Finds the entry that let `username` in: the most recent entry by someone else that names them,
 * older than their latest "joined" line and newer than any earlier "left" (a previous membership).
 * Covers "X invited <username>" and any other wording Hypixel uses for accepting a request.
 */
function findJoinSource(entries, username) {
  const name = username.toLowerCase();
  const mentions = (text) => text.toLowerCase().split(/[\s']+/).includes(name);
  const isOwn = (entry, verb) => entry.actor.toLowerCase() === name && entry.action.toLowerCase() === verb;

  const joinedAt = entries.findIndex((entry) => isOwn(entry, "joined"));
  for (const entry of entries.slice(joinedAt + 1)) {
    if (isOwn(entry, "left")) break;
    if (entry.actor.toLowerCase() !== name && mentions(entry.action) && !/^(set rank|kicked|promoted|demoted|muted|unmuted)/i.test(entry.action)) {
      return entry;
    }
  }

  return null;
}

/** Runs /g log and resolves with the parsed first page, or rejects if Hypixel doesn't answer in time. */
function readGuildLog() {
  return new Promise((resolve, reject) => {
    const listener = (message) => {
      const text = message.toString();
      if (!LOG_HEADER.test(stripFormatting(text))) return;

      clearTimeout(timeout);
      bot.removeListener("message", listener);
      resolve(parseGuildLog(text));
    };

    const timeout = setTimeout(() => {
      bot.removeListener("message", listener);
      reject(new Error("No reply to /g log (the bot's guild rank may not be allowed to view it)."));
    }, TIMEOUT_MS);

    bot.on("message", listener);
    bot.chat("/g log");
  });
}

/** @returns {Promise<{ time: string, actor: string, action: string } | null>} */
async function lookUpJoinSource(username) {
  const entries = await readGuildLog();
  return findJoinSource(entries, username);
}

module.exports = { lookUpJoinSource, parseGuildLog, findJoinSource };
