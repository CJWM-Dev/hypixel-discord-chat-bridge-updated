const HypixelDiscordChatBridgeError = require("../../contracts/errorHandler.js");
const { SuccessEmbed } = require("../../contracts/embedHandler.js");
const { buildWeeklyReport, postWeeklyReport } = require("../../minecraft/other/gexpWeeklyReport.js");

module.exports = {
  name: "gexp-report",
  description: "Staff: preview the weekly GEXP report, or post it to the report channel now.",
  moderatorOnly: true,
  requiresBot: true,
  options: [
    {
      name: "post",
      description: "Post it to the report channel instead of only showing it to you",
      type: 5,
      required: false
    }
  ],

  execute: async (interaction) => {
    try {
      if (interaction.options.getBoolean("post") === true) {
        await postWeeklyReport();
        return await interaction.followUp({ embeds: [new SuccessEmbed("Posted the GEXP report to the report channel.")] });
      }

      await interaction.followUp({ embeds: [await buildWeeklyReport()] });
    } catch (error) {
      if (error instanceof HypixelDiscordChatBridgeError) throw error;
      console.error(error);
      throw new HypixelDiscordChatBridgeError(`Unable to build the GEXP report: ${error.message}`);
    }
  }
};
