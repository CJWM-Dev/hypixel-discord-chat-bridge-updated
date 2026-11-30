// Counts how often each command is used, for /command-stats. Minecraft (!) and Discord (/) commands
// are kept apart, with a count per day so the totals can be narrowed to recent days.
// Stored in data/commandStats.json: { version, since, commands: { "minecraft:skills": { "2026-11-30": 4 } } }

const { existsSync, readFileSync, writeFileSync, mkdirSync } = require("fs");

const FILE = "data/commandStats.json";
const SAVE_DELAY_MS = 10 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

let stats = null;
let saveTimer = null;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function load() {
  if (stats) return stats;

  try {
    stats = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : null;
  } catch (error) {
    console.error(`Unable to read command stats, starting fresh: ${error.message}`);
  }

  if (!stats || typeof stats.commands !== "object") {
    stats = { version: 1, since: today(), commands: {} };
  }

  return stats;
}

function save() {
  saveTimer = null;
  try {
    mkdirSync("data", { recursive: true });
    writeFileSync(FILE, JSON.stringify(stats, null, 2));
  } catch (error) {
    console.error(`Unable to save command stats: ${error.message}`);
  }
}

/**
 * Records one use of a command. Saving is batched so a burst of commands means one write.
 * @param {"minecraft" | "discord"} platform
 * @param {string} name - the command's main name, not the alias that was typed
 */
function recordCommandUse(platform, name) {
  if (!name) return;

  const data = load();
  const key = `${platform}:${name.toLowerCase()}`;
  const days = (data.commands[key] ??= {});
  const date = today();
  days[date] = (days[date] ?? 0) + 1;

  if (!saveTimer) {
    saveTimer = setTimeout(save, SAVE_DELAY_MS);
    saveTimer.unref?.();
  }
}

/**
 * Pure ranking, separate from storage so it can be tested.
 * @param {Record<string, Record<string, number>>} commands
 * @param {{ platform?: "all" | "minecraft" | "discord", days?: number | null, now?: Date }} options
 * @returns {{ platform: string, name: string, uses: number }[]} most used first
 */
function rankCommands(commands, { platform = "all", days = null, now = new Date() } = {}) {
  const cutoff = days ? new Date(now.getTime() - (days - 1) * DAY_MS).toISOString().slice(0, 10) : null;

  return Object.entries(commands)
    .map(([key, perDay]) => {
      const [commandPlatform, name] = key.split(":");
      const uses = Object.entries(perDay)
        .filter(([date]) => cutoff === null || date >= cutoff)
        .reduce((sum, [, count]) => sum + count, 0);
      return { platform: commandPlatform, name, uses };
    })
    .filter((entry) => entry.uses > 0 && (platform === "all" || entry.platform === platform))
    .sort((left, right) => right.uses - left.uses || left.name.localeCompare(right.name));
}

function getCommandStats(options) {
  const data = load();
  return { since: data.since, ranking: rankCommands(data.commands, options) };
}

// Write anything still waiting when the bot shuts down.
process.once("exit", () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    save();
  }
});

module.exports = { recordCommandUse, getCommandStats, rankCommands };
