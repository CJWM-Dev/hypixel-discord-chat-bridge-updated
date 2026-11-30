// Posts a short GEXP summary to a staff channel once a week: how many members are below the
// requirement and the 10 lowest earners. Members on an inactivity notice are left out of both.
const cron = require("node-cron");
const config = require("../../../config.json");
const { Embed } = require("../../contracts/embedHandler.js");
const { TIMEFRAMES, calculateMemberActivity, getModerationRows } = require("../../contracts/gexpActivity.js");
const { getActiveInactivity } = require("../../contracts/inactivity.js");
const { populateUsernames, refreshGexpHistory } = require("./gexpTracker.js");

const LOWEST_COUNT = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

function getReportConfig() {
  const report = config.minecraft.gexpTracking?.weeklyReport ?? {};
  const timeframeKey = TIMEFRAMES[report.timeframe] ? report.timeframe : "weekly";

  return {
    enabled: report.enabled === true,
    channelId: report.channel || config.discord.channels.officerChannel,
    dayOfWeek: Number.isInteger(report.dayOfWeek) && report.dayOfWeek >= 0 && report.dayOfWeek <= 6 ? report.dayOfWeek : 1,
    hourUtc: Number.isInteger(report.hourUtc) && report.hourUtc >= 0 && report.hourUtc <= 23 ? report.hourUtc : 0,
    timeframeKey
  };
}

/**
 * Pure part of the report, kept separate so it can be tested without Hypixel or Discord.
 * @param {{ uuid: string, username?: string, joined: number, inactive: boolean, activity: object }[]} rows
 */
function summarizeReport(rows, threshold, timeframeDays) {
  const { belowRows, completeRows, excusedRows, incompleteRows } = getModerationRows(rows, threshold, timeframeDays);
  const lowestRows = completeRows
    .filter((row) => row.inactive !== true)
    .sort((left, right) => left.activity.total - right.activity.total || (left.username ?? left.uuid).localeCompare(right.username ?? right.uuid))
    .slice(0, LOWEST_COUNT);

  return { belowCount: belowRows.length, excusedCount: excusedRows.length, incompleteCount: incompleteRows.length, lowestRows };
}

async function buildWeeklyReport(endDate = new Date(Date.now() - DAY_MS)) {
  // Loaded here, not at the top, because gexpCommand pulls in Discord-only modules.
  const { formatting } = require("../../discord/commands/gexpCommand.js");
  const { activityIndicator, formatMembership, formatNumber, safeUsername } = formatting;
  const { timeframeKey } = getReportConfig();
  const timeframe = TIMEFRAMES[timeframeKey];
  const threshold = Number(config.minecraft.gexpTracking?.kickThresholds?.[timeframeKey] ?? 0);

  const { guild, history } = await refreshGexpHistory();
  await populateUsernames(guild.members, history);
  const inactivity = getActiveInactivity();

  const rows = guild.members.map((member) => ({
    uuid: member.uuid,
    username: history.members[member.uuid]?.username,
    joined: Number(member.joined),
    inactive: Object.hasOwn(inactivity, member.uuid),
    // Ends yesterday so the report covers full days only.
    activity: calculateMemberActivity(history.members[member.uuid]?.days, timeframe.days, endDate)
  }));

  const { belowCount, excusedCount, incompleteCount, lowestRows } = summarizeReport(rows, threshold, timeframe.days);
  const period = rows[0]?.activity ?? calculateMemberActivity({}, timeframe.days, endDate);

  const lowestLines = lowestRows.map(
    (row, index) =>
      `${index + 1}. ${activityIndicator(row.activity, threshold, timeframe.days)} **${safeUsername(row.username, row.uuid)}** — ${formatNumber(
        row.activity.total
      )} GEXP · ${row.activity.activeDays}/${timeframe.days} days active · ${formatMembership(row.joined)}`
  );

  return new Embed()
    .setTitle(`${timeframe.label} GEXP Report`)
    .setDescription(
      `**Period (UTC):** ${period.startDate} to ${period.endDate} · **Requirement:** ${formatNumber(threshold)}\n\n` +
        `❌ **${belowCount}** below requirement` +
        (excusedCount > 0 ? ` (+${excusedCount} 💤 on an inactivity notice, not counted)` : "") +
        `\n⏳ ${incompleteCount} without a full ${timeframe.days} days of data (not counted)\n\n` +
        `**Lowest ${LOWEST_COUNT}** (members on an inactivity notice left out)\n` +
        (lowestLines.join("\n") || "No members with a full record yet.")
    )
    .setFooter({ text: "Use /manage-inactivity to excuse a member · /gexp for the full list" });
}

async function postWeeklyReport() {
  const { channelId } = getReportConfig();
  const channel = client.channels.cache.get(channelId);
  if (!channel) {
    throw new Error(`The GEXP report channel (${channelId}) could not be found.`);
  }

  await channel.send({ embeds: [await buildWeeklyReport()], allowedMentions: { parse: [] } });
}

let started = false;

function startGexpWeeklyReport() {
  const report = getReportConfig();
  if (started || !report.enabled || config.minecraft.gexpTracking?.enabled === false) return;

  started = true;
  // 15 minutes past the hour, after the daily GEXP collection at :05.
  cron.schedule(
    `15 ${report.hourUtc} * * ${report.dayOfWeek}`,
    () => postWeeklyReport().catch((error) => console.error(`Unable to post the weekly GEXP report: ${error.message}`)),
    { timezone: "UTC" }
  );
}

module.exports = { buildWeeklyReport, postWeeklyReport, startGexpWeeklyReport, summarizeReport };
