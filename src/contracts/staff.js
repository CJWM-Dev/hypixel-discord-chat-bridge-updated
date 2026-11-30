const config = require("../../config.json");

// Guild rank tags, as shown after a name in guild chat.
const STAFF_GUILD_RANKS = ["gm", "admin", "elite"];

/** @param {string | undefined} guildRank - With or without brackets and colour codes. */
function isStaffGuildRank(guildRank) {
  const tag = (guildRank ?? "").replace(/§[0-9a-fk-or]|[[\]]/g, "").trim();

  return STAFF_GUILD_RANKS.includes(tag.toLowerCase());
}

/**
 * Unlike the admin command check, this ignores `checkPerms`, which would otherwise make everyone staff.
 * @param {import("discord.js").Message} message
 */
function isStaffDiscordMessage(message) {
  const userId = message?.author?.id;
  if (config.discord.commands.users.includes(userId)) {
    return true;
  }

  const roles = message?.member?.roles?.cache;
  return roles?.has(config.discord.commands.commandRole) === true;
}

module.exports = { isStaffGuildRank, isStaffDiscordMessage };
