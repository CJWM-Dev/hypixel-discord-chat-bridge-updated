const { Embed } = require("../../contracts/embedHandler.js");

// Keep in step with the Contributors section of README.md.
const CONTRIBUTORS = [
  {
    name: "ElongateArms",
    work: "Most of the SkyBlock stat commands and their fixes, image/GIF/emoji relay between Discord and Minecraft, the link filter, blacklists and ping controls, command cooldowns, and the auto-deploy setup."
  },
  {
    name: "AirmailSoap3209",
    work: "Set up and maintains the bot. GEXP tracking, /gexp and the weekly GEXP report, inactivity management, verification and role fixes, staff command logging, !ask and !safari."
  }
]

module.exports = {
  name: "credits",
  description: "Shows who made this bot.",
  CONTRIBUTORS,

  execute: async (interaction) => {
    const contributors = CONTRIBUTORS.map(({ name, work }) => `**${name.replace(/_/g, "\\_")}**\n${work}`).join("\n\n");

    const embed = new Embed()
      .setTitle("Credits")
      .setDescription(
        `${contributors}\n\n` +
          `**Based on** [hypixel-discord-chat-bridge](https://github.com/DuckySoLucky/hypixel-discord-chat-bridge) by DuckySoLucky, ` +
          `with commands by Kathund, Altpapier, dallincotton06 and Zickles.\n` +
          `Data from the Hypixel API, SkyHelper, SkyCrypt, Mowojang, Senither, Pixelicc, DawJaw and Soopy.`
      );

    await interaction.followUp({ embeds: [embed] });
  }
};
