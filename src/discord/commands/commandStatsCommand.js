const { Embed } = require("../../contracts/embedHandler.js");
const { getCommandStats } = require("../../contracts/commandStats.js");
const config = require("../../../config.json");

const TOP_COUNT = 15;
const PERIODS = { all: { days: null, label: "all time" }, month: { days: 30, label: "last 30 days" }, week: { days: 7, label: "last 7 days" }, today: { days: 1, label: "today (UTC)" } };

module.exports = {
  name: "command-stats",
  description: "Shows the most used bot commands, in Minecraft and Discord.",
  options: [
    {
      name: "platform",
      description: "Which commands to count (default: both)",
      type: 3,
      required: false,
      choices: [
        { name: "Both", value: "all" },
        { name: "Minecraft (!)", value: "minecraft" },
        { name: "Discord (/)", value: "discord" }
      ]
    },
    {
      name: "period",
      description: "How far back to count (default: all time)",
      type: 3,
      required: false,
      choices: [
        { name: "All time", value: "all" },
        { name: "Last 30 days", value: "month" },
        { name: "Last 7 days", value: "week" },
        { name: "Today", value: "today" }
      ]
    }
  ],

  execute: async (interaction) => {
    const platform = interaction.options.getString("platform") ?? "all";
    const period = PERIODS[interaction.options.getString("period") ?? "all"];
    const { since, ranking } = getCommandStats({ platform, days: period.days });

    const total = ranking.reduce((sum, entry) => sum + entry.uses, 0);
    const prefix = (entry) => (entry.platform === "discord" ? "/" : entry.name.startsWith("-") ? "" : config.minecraft.bot.prefix);
    const lines = ranking
      .slice(0, TOP_COUNT)
      .map((entry, index) => `${index + 1}. \`${prefix(entry)}${entry.name}\` — ${entry.uses.toLocaleString("en-US")} (${((entry.uses / total) * 100).toFixed(1)}%)`);

    const platformLabel = { all: "Minecraft and Discord", minecraft: "Minecraft", discord: "Discord" }[platform];
    const embed = new Embed()
      .setTitle(`Most used commands: ${period.label}`)
      .setDescription(
        `${platformLabel} · **${total.toLocaleString("en-US")}** uses across **${ranking.length}** commands\n\n` +
          (lines.join("\n") || "No commands have been used in this period yet.") +
          `\n\n-# Counting since ${since}.`
      );

    await interaction.followUp({ embeds: [embed] });
  }
};
