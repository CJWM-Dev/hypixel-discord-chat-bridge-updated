const { EmbedBuilder } = require("discord.js");

// The one footer every bot reply uses. Credits live in /credits and the README instead.
const FOOTER = { text: "Hypixel Guard · /help for commands · /credits" };

/**
 * Constructs a new instance of the class.
 * @param {number|string} color - The color of the embed
 * @param {string} title - The title of the embed.
 * @param {string} description - The description of the embed.
 */
class Embed extends EmbedBuilder {
  constructor() {
    super();

    this.setColor(3447003);
    this.setFooter(FOOTER);
  }
}

/**
 * ErrorEmbed class for success messages.
 * @extends {Embed}
 */
class ErrorEmbed extends Embed {
  /**
   * Constructs a new ErrorEmbed instance.
   * @param {string} description - The description of the error.
   */
  constructor(description) {
    super();

    this.setAuthor({ name: "An Error has occurred" });
    this.setColor(15548997);
    this.setFooter(FOOTER);

    this.setDescription(description);
  }
}

/**
 * SuccessEmbed class for success messages.
 * @extends {Embed}
 */
class SuccessEmbed extends Embed {
  /**
   * Constructs a new SuccessEmbed instance.
   * @param {string} description - The description of the success.
   */
  constructor(description) {
    super();

    this.setAuthor({ name: "Success" });
    this.setColor(5763719);
    this.setFooter(FOOTER);

    this.setDescription(description);
  }
}

module.exports = {
  FOOTER,
  Embed,
  ErrorEmbed,
  SuccessEmbed
};
