// Posts an audit entry to the logging channel for every staff command: who ran it, where, when,
// what they passed in and what the bot replied with.
const { ApplicationCommandOptionType, EmbedBuilder } = require("discord.js");
const config = require("../../config.json");

const FIELD_LIMIT = 1024;

/** Staff commands are the ones gated by moderatorOnly, plus those that check the staff role themselves (staffCommand). */
function isStaffCommand(command) {
  return command?.moderatorOnly === true || command?.staffCommand === true;
}

function truncate(text, limit = FIELD_LIMIT) {
  const value = String(text ?? "").trim();
  if (value.length === 0) return "—";
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}

function formatOption(option) {
  switch (option.type) {
    case ApplicationCommandOptionType.Subcommand:
    case ApplicationCommandOptionType.SubcommandGroup:
      return [`${option.name}`, ...(option.options ?? []).map(formatOption)].join(" ");
    case ApplicationCommandOptionType.User:
      return `${option.name}: <@${option.value}> (${option.user?.username ?? option.value})`;
    case ApplicationCommandOptionType.Role:
      return `${option.name}: <@&${option.value}>`;
    case ApplicationCommandOptionType.Channel:
      return `${option.name}: <#${option.value}>`;
    case ApplicationCommandOptionType.Attachment:
      return `${option.name}: ${option.attachment?.url ?? option.value}`;
    default:
      return `${option.name}: ${option.value}`;
  }
}

function formatInput(interaction) {
  const options = interaction.options?.data ?? [];
  return options.length === 0 ? "No options" : options.map(formatOption).join("\n");
}

/** Turns whatever was passed to reply/followUp/editReply into readable text. */
function describeReply(payload) {
  if (payload === undefined || payload === null) return "";
  if (typeof payload === "string") return payload;

  const parts = [];
  if (payload.content) parts.push(payload.content);
  for (const raw of payload.embeds ?? []) {
    const embed = raw?.data ?? raw;
    const lines = [embed.author?.name, embed.title, embed.description].filter(Boolean);
    for (const field of embed.fields ?? []) lines.push(`${field.name}: ${field.value}`);
    parts.push(lines.join("\n"));
  }
  if ((payload.files ?? []).length > 0) parts.push(`[${payload.files.length} file(s) attached]`);
  if ((payload.components ?? []).length > 0) parts.push("[buttons]");

  return parts.join("\n");
}

/** Records every reply the command sends, without changing what the user sees. */
function captureReplies(interaction) {
  const replies = [];
  for (const method of ["reply", "followUp", "editReply", "update"]) {
    if (typeof interaction[method] !== "function") continue;
    const original = interaction[method].bind(interaction);
    interaction[method] = (payload, ...rest) => {
      replies.push(describeReply(payload));
      return original(payload, ...rest);
    };
  }

  return replies;
}

/**
 * @param {import("discord.js").Interaction} interaction
 * @param {{ name: string, input: string, replies: string[], status: "success" | "failed" | "error", error?: unknown, startedAt: number }} entry
 */
async function logStaffAction(interaction, { name, input, replies, status, error, startedAt }) {
  try {
    const channel = interaction.client.channels.cache.get(config.discord.channels.loggingChannel);
    if (!channel) return;

    const user = interaction.user;
    const unix = Math.floor(startedAt / 1000);
    const statusText = {
      success: "✅ Completed",
      failed: `⛔ Refused: ${error?.message ?? error ?? "unknown reason"}`,
      error: `❌ Error: ${error?.message ?? error ?? "unknown error"}`
    }[status];

    const embed = new EmbedBuilder()
      .setColor({ success: 0x57f287, failed: 0xfee75c, error: 0xed4245 }[status])
      .setAuthor({ name: `${user.username} used ${name}`, iconURL: user.displayAvatarURL() })
      .addFields(
        { name: "User", value: `<@${user.id}> (${user.username}, \`${user.id}\`)`, inline: true },
        { name: "Channel", value: interaction.channelId ? `<#${interaction.channelId}>` : "Unknown", inline: true },
        { name: "Time", value: `<t:${unix}:F> (took ${((Date.now() - startedAt) / 1000).toFixed(1)}s)`, inline: false },
        { name: "Input", value: truncate(input) },
        { name: "Output", value: truncate(replies.filter(Boolean).join("\n\n")) },
        { name: "Result", value: truncate(statusText) }
      )
      .setFooter({ text: "Staff command log" })
      .setTimestamp(startedAt);

    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch (logError) {
    console.error(`Unable to write staff command log: ${logError.message}`);
  }
}

module.exports = { isStaffCommand, formatInput, captureReplies, logStaffAction };
