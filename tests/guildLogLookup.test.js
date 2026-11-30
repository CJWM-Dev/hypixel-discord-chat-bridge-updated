const { describe, it, expect } = require("@jest/globals");
const { parseGuildLog, findJoinSource } = require("../src/minecraft/other/guildLogLookup.js");

// A real /g log page, colour codes included.
const PAGE = [
  "-----------------------------------------------------",
  "                            §6Guild Log (Page 1 of 95) >>",
  "",
  "§7Nov 30 2026 05:01 GMT: §aHG_Bridge§7 set rank of §eCharlesMa529 §7to §eLieutenant",
  "§7Nov 29 2026 23:02 GMT: §aCharlesMa529§7 joined",
  "§7Nov 29 2026 22:17 GMT: §aThyRandomOne§7 invited §eCharlesMa529",
  "§7Nov 29 2026 22:13 GMT: §aCharlesMa529§7 left",
  "§7Nov 29 2026 17:39 GMT: §aTime2Run§7 joined",
  "§7Nov 29 2026 17:39 GMT: §aTGurk§7 invited §eTime2Run",
  "-----------------------------------------------------"
].join("\n");

describe("guild log lookup", () => {
  const entries = parseGuildLog(PAGE);

  it("parses each log line and strips colour codes", () => {
    expect(entries).toHaveLength(6);
    expect(entries[2]).toEqual({ time: "Nov 29 2026 22:17 GMT", actor: "ThyRandomOne", action: "invited CharlesMa529" });
  });

  it("finds who invited a member, ignoring later rank changes", () => {
    expect(findJoinSource(entries, "CharlesMa529")?.actor).toBe("ThyRandomOne");
    expect(findJoinSource(entries, "time2run")?.actor).toBe("TGurk");
  });

  it("returns null when the member isn't on the page", () => {
    expect(findJoinSource(entries, "Nobody")).toBeNull();
  });
});
