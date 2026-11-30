// Posts a one-line entry to the logging channel for every staff command: who ran it and what they typed.
const { ApplicationCommandOptionType, EmbedBuilder } = require("discord.js");
const config = require("../../config.json");

const DESCRIPTION_LIMIT = 4000;

/** Staff commands are the ones gated by moderatorOnly, plus those that check the staff role themselves (staffCommand). */
function isStaffCommand(command) {
  return command?.moderatorOnly === true || command?.staffCommand === true;
}

function formatOption(option) {
  switch (option.type) {
    case ApplicationCommandOptionType.Subcommand:
    case ApplicationCommandOptionType.SubcommandGroup:
      return [option.name, ...(option.options ?? []).map(formatOption)].join(" ");
    case ApplicationCommandOptionType.User:
      return `${option.name}: <@${option.value}>`;
    case ApplicationCommandOptionType.Role:
      return `${option.name}: <@&${option.value}>`;
    case ApplicationCommandOptionType.Channel:
      return `${option.name}: <#${option.value}>`;
    default:
      return `${option.name}: ${option.value}`;
  }
}

function formatInput(interaction) {
  return (interaction.options?.data ?? []).map(formatOption).join(" ");
}

/**
 * @param {import("discord.js").Interaction} interaction
 * @param {{ name: string, input: string, status: "success" | "failed" | "error", error?: unknown }} entry
 */
async function logStaffAction(interaction, { name, input, status, error }) {
  try {
    const channel = interaction.client.channels.cache.get(config.discord.channels.loggingChannel);
    if (!channel) return;

    // Backticks in what was typed would break out of the code formatting.
    const typed = `${name}${input ? ` ${input}` : ""}`.replace(/`/g, "'");
    let line = `<@${interaction.user.id}> ran \`${typed}\``;
    if (status !== "success") {
      line += `\n${status === "failed" ? "⛔ Refused" : "❌ Error"}: ${error?.message ?? error ?? "unknown"}`;
    }

    const embed = new EmbedBuilder()
      .setColor({ success: 0x5865f2, failed: 0xfee75c, error: 0xed4245 }[status])
      .setDescription(line.length > DESCRIPTION_LIMIT ? `${line.slice(0, DESCRIPTION_LIMIT - 1)}…` : line)
      .setTimestamp();

    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch (logError) {
    console.error(`Unable to write staff command log: ${logError.message}`);
  }
}

module.exports = { isStaffCommand, formatInput, logStaffAction };
