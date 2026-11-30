// Posts a short GEXP summary to a staff channel once a week, covering the last two weeks: how many
// members are below the requirement and the 10 lowest earners. Members on an inactivity notice are left out of both.
const cron = require("node-cron");
const config = require("../../../config.json");
const { Embed } = require("../../contracts/embedHandler.js");
const { calculateMemberActivity, getDateWindow, getEarliestRecordedDate, getModerationRows } = require("../../contracts/gexpActivity.js");
const { getActiveInactivity } = require("../../contracts/inactivity.js");
const { populateUsernames, refreshGexpHistory } = require("./gexpTracker.js");

const LOWEST_COUNT = 10;
const ONE_WEEK = 7;
const TWO_WEEKS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function getReportConfig() {
  const report = config.minecraft.gexpTracking?.weeklyReport ?? {};

  return {
    enabled: report.enabled === true,
    channelId: report.channel || config.discord.channels.officerChannel,
    dayOfWeek: Number.isInteger(report.dayOfWeek) && report.dayOfWeek >= 0 && report.dayOfWeek <= 6 ? report.dayOfWeek : 1,
    hourUtc: Number.isInteger(report.hourUtc) && report.hourUtc >= 0 && report.hourUtc <= 23 ? report.hourUtc : 0
  };
}

/**
 * The report looks back two weeks (this week and last week), except in the very first week of
 * tracking, when there is only one week of data to show.
 * @param {string | null} earliestDate - first recorded day, "YYYY-MM-DD"
 * @param {Date} endDate - last day the report covers
 */
function chooseReportWindow(earliestDate, endDate) {
  const twoWeeksStart = getDateWindow(TWO_WEEKS, endDate)[0];
  const twoWeeks = earliestDate !== null && earliestDate <= twoWeeksStart;

  return twoWeeks ? { weeks: 2, days: TWO_WEEKS, thresholdKey: "biweekly" } : { weeks: 1, days: ONE_WEEK, thresholdKey: "weekly" };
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

  const { guild, history } = await refreshGexpHistory();
  await populateUsernames(guild.members, history);
  const inactivity = getActiveInactivity();

  const window = chooseReportWindow(getEarliestRecordedDate(history.members), endDate);
  const threshold = Number(config.minecraft.gexpTracking?.kickThresholds?.[window.thresholdKey] ?? 0);
  const previousWeekEnd = new Date(endDate.getTime() - ONE_WEEK * DAY_MS);

  const rows = guild.members.map((member) => {
    const days = history.members[member.uuid]?.days;
    return {
      uuid: member.uuid,
      username: history.members[member.uuid]?.username,
      joined: Number(member.joined),
      inactive: Object.hasOwn(inactivity, member.uuid),
      // Ends yesterday so the report covers full days only.
      activity: calculateMemberActivity(days, window.days, endDate),
      thisWeek: calculateMemberActivity(days, ONE_WEEK, endDate).total,
      lastWeek: calculateMemberActivity(days, ONE_WEEK, previousWeekEnd).total
    };
  });

  const { belowCount, excusedCount, incompleteCount, lowestRows } = summarizeReport(rows, threshold, window.days);
  const period = rows[0]?.activity ?? calculateMemberActivity({}, window.days, endDate);

  const weekSplit = (row) => (window.weeks === 2 ? ` (this week ${formatNumber(row.thisWeek)} · last week ${formatNumber(row.lastWeek)})` : "");
  const lowestLines = lowestRows.map(
    (row, index) =>
      `${index + 1}. ${activityIndicator(row.activity, threshold, window.days)} **${safeUsername(row.username, row.uuid)}** — ${formatNumber(
        row.activity.total
      )} GEXP${weekSplit(row)} · ${row.activity.activeDays}/${window.days} days active · ${formatMembership(row.joined)}`
  );

  return new Embed()
    .setTitle(window.weeks === 2 ? "GEXP Report: last 2 weeks" : "GEXP Report: this week")
    .setDescription(
      `**Period (UTC):** ${period.startDate} to ${period.endDate} · **Requirement:** ${formatNumber(threshold)} (${window.thresholdKey})\n\n` +
        `❌ **${belowCount}** below requirement` +
        (excusedCount > 0 ? ` (+${excusedCount} 💤 on an inactivity notice, not counted)` : "") +
        `\n⏳ ${incompleteCount} without a full ${window.days} days of data (not counted)\n\n` +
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

module.exports = { buildWeeklyReport, chooseReportWindow, postWeeklyReport, startGexpWeeklyReport, summarizeReport };
