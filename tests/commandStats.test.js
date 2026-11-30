const { describe, it, expect } = require("@jest/globals");
const { rankCommands } = require("../src/contracts/commandStats.js");

describe("command stats ranking", () => {
  const now = new Date("2026-11-30T12:00:00.000Z");
  const commands = {
    "minecraft:skills": { "2026-11-30": 5, "2026-10-01": 20 },
    "minecraft:hotm": { "2026-11-29": 8 },
    "discord:gexp": { "2026-11-25": 3 },
    "discord:ping": { "2026-01-01": 1 }
  };

  it("ranks all-time uses across both platforms, most used first", () => {
    expect(rankCommands(commands, { now }).map((entry) => [entry.name, entry.uses])).toEqual([
      ["skills", 25],
      ["hotm", 8],
      ["gexp", 3],
      ["ping", 1]
    ]);
  });

  it("filters by platform", () => {
    expect(rankCommands(commands, { platform: "discord", now }).map((entry) => entry.name)).toEqual(["gexp", "ping"]);
  });

  it("only counts the chosen number of recent days", () => {
    expect(rankCommands(commands, { days: 7, now }).map((entry) => [entry.name, entry.uses])).toEqual([
      ["hotm", 8],
      ["skills", 5],
      ["gexp", 3]
    ]);
    expect(rankCommands(commands, { days: 1, now }).map((entry) => entry.name)).toEqual(["skills"]);
  });
});
