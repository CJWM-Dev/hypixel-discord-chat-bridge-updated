const { describe, it, expect } = require("@jest/globals");
const { chooseReportWindow, summarizeReport } = require("../src/minecraft/other/gexpWeeklyReport.js");

describe("weekly GEXP report", () => {
  const endDate = new Date("2026-11-29T12:00:00.000Z"); // window: Nov 16 – Nov 29

  it("covers only one week in the first week of tracking", () => {
    expect(chooseReportWindow("2026-11-23", endDate)).toEqual({ weeks: 1, days: 7, thresholdKey: "weekly" });
    expect(chooseReportWindow(null, endDate).weeks).toBe(1);
  });

  it("covers the last two weeks once there is two weeks of data", () => {
    expect(chooseReportWindow("2026-11-16", endDate)).toEqual({ weeks: 2, days: 14, thresholdKey: "biweekly" });
    expect(chooseReportWindow("2026-10-01", endDate).weeks).toBe(2);
  });

  const row = (uuid, total, extra = {}) => ({ uuid, username: uuid, activity: { total, recordedDays: 7 }, ...extra });

  it("counts members below the requirement and lists the lowest 10, skipping members on a notice", () => {
    const rows = [
      ...Array.from({ length: 12 }, (_, index) => row(`m${String(index).padStart(2, "0")}`, index * 10000)),
      row("away", 0, { inactive: true }),
      row("new", 0, { activity: { total: 0, recordedDays: 2 } })
    ];

    const report = summarizeReport(rows, 50000, 7);

    expect(report.belowCount).toBe(5); // 0, 10k, 20k, 30k, 40k
    expect(report.excusedCount).toBe(1);
    expect(report.incompleteCount).toBe(1);
    expect(report.lowestRows).toHaveLength(10);
    expect(report.lowestRows.map((r) => r.uuid)).not.toContain("away");
    expect(report.lowestRows[0].uuid).toBe("m00");
  });
});
