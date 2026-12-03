const { delay, formatError } = require("../../contracts/helperFunctions.js");
const minecraftCommand = require("../../contracts/minecraftCommand.js");

// Minecraft usernames are 1-16 letters, numbers or underscores.
const USERNAME_REGEX = /^\w{1,16}$/;

class warpoutCommand extends minecraftCommand {
  /** @param {import("minecraft-protocol").Client} minecraft */
  constructor(minecraft) {
    super(minecraft);
    this.name = "warpout";
    this.aliases = ["warp"];
    this.description = "Warp player out of the game";
    this.options = [];
    this.isOnCooldown = false;
  }
  /**
   * @param {string} player
   * @param {string} message
   * */
  async onCommand(player, message) {
    try {
      if (this.isOnCooldown) {
        return this.send(`${player} Command is on cooldown`);
      }

      // Filter out the empty entries that extra spaces in the message create.
      const [user] = this.getArgs(message).filter(Boolean);
      if (user === undefined) {
        throw "Please provide a username!";
      }

      // Checked before anything is sent: the name goes straight into "/p invite", so anything that isn't a
      // Minecraft username (from game chat or Discord) is turned away here.
      if (!USERNAME_REGEX.test(user)) {
        throw "Invalid username.";
      }

      this.isOnCooldown = true;
      // Go to a normal lobby first: a party can't be warped from Limbo. (SkyBlock isn't an option,
      // Hypixel turns the bot away for using an older Minecraft version.)
      bot.chat("/lobby megawalls");
      await delay(250);
      bot.chat("/p leave");
      await delay(500);

      let warpSent = false;

      // @ts-ignore
      const warpoutListener = async (message) => {
        message = message.toString();

        if (message.includes("You cannot invite that player since they're not online.")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`${user} is offline!`);
        } else if (message.includes("You cannot invite that player")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`${user} has party requests disabled!`);
        } else if (message.includes("invited") && message.includes("to the party! They have 60 seconds to accept.")) {
          this.send(`Partying ${user}...`);
        } else if (message.includes(" joined the party.")) {
          warpSent = true;
          this.send(`${user} joined the party, warping...`);
          bot.chat("/p warp");
        } else if (/^You summoned .+ to your server\.?$/m.test(message)) {
          // Hypixel: "You summoned [MVP+] Floor7Sweat to your server."
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`Successfully warped ${user}!`);
          bot.chat("/p disband");
          await delay(1500);
          bot.chat("/limbo");
        } else if (message.includes(" cannot warp from Limbo")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`${user} cannot be warped from Limbo! Disbanding party..`);
          bot.chat("/p disband");
        } else if (message.includes(" is not allowed on your server!")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`${user} is not allowed on my server! Disbanding party..`);
          bot.chat("/p leave");
          await delay(1500);
          this.send("\u00a7");
        } else if (message.includes("You are not allowed to invite players.")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`Somehow I'm not allowed to invite players? Disbanding party..`);
          bot.chat("/p disband");
          await delay(1500);
          bot.chat("/limbo");
        } else if (message.includes("You are not allowed to disband this party.")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`Somehow I'm not allowed to disband this party? Leaving party..`);
          bot.chat("/p leave");
          await delay(1500);
          bot.chat("/limbo");
        } else if (message.includes("You can't party warp into limbo!")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`Somehow I'm inside in limbo? Disbanding party..`);
          bot.chat("/p disband");
        } else if (message.includes("Couldn't find a player with that name!")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`Couldn't find a player with that name!`);
          bot.chat("/p disband");
        } else if (message.includes("You cannot party yourself!")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`I cannot party myself!`);
        } else if (message.includes("didn't warp correctly!")) {
          bot.removeListener("message", warpoutListener);
          this.isOnCooldown = false;
          this.send(`${user} didn't warp correctly! Please try again..`);
          bot.chat("/p disband");
        }
      };

      bot.on("message", warpoutListener);
      bot.chat(`/p invite ${user} `);
      // Hypixel party invites last 60 seconds, so wait that long before giving up.
      setTimeout(() => {
        bot.removeListener("message", warpoutListener);

        if (this.isOnCooldown === true) {
          this.send(
            warpSent
              ? `Warp sent to ${user}, but Hypixel didn't confirm it. Disbanding party..`
              : `${user} didn't accept the party invite in time.`
          );
          bot.chat("/p disband");
          bot.chat("/limbo");

          this.isOnCooldown = false;
        }
      }, 60000);
    } catch (error) {
      this.send(`${player} ${formatError(error)}`);
      this.isOnCooldown = false;
    }
  }
}

module.exports = warpoutCommand;
