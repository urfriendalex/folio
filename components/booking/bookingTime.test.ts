import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  buildMonth,
  formatDay,
  formatTimeRange,
  getBucketFill,
  getHourBuckets,
  getWeekdays,
  readAvailability,
  shiftMonth,
} from "./bookingTime";

const NOON = Date.parse("2027-01-04T12:00:00Z");

describe("months", () => {
  it("lays January 2027 out from Monday and from Sunday", () => {
    assert.deepEqual(buildMonth("2027-01", 1)[0], [null, null, null, null, "2027-01-01", "2027-01-02", "2027-01-03"]);
    assert.deepEqual(buildMonth("2027-01", 7)[0], [null, null, null, null, null, "2027-01-01", "2027-01-02"]);
    assert.equal(buildMonth("2027-02", 1).length, 4);
    assert.ok(buildMonth("2027-05", 1).every((week) => week.length === 7));
  });

  it("matches the weekday header to the first day of the week", () => {
    assert.equal(getWeekdays(1)[0].short, "Mon");
    assert.equal(getWeekdays(7)[0].short, "Sun");
    assert.equal(getWeekdays(6)[0].short, "Sat");
  });

  it("crosses years and clock changes", () => {
    assert.equal(shiftMonth("2026-12", 1), "2027-01");
    assert.equal(shiftMonth("2027-01", -1), "2026-12");
    assert.equal(addDays("2027-03-27", 2), "2027-03-29");
  });
});

describe("availability", () => {
  it("files a time under the visitor's own day", () => {
    const slots = { "2027-01-05": [{ start: "2027-01-05T17:30:00+01:00" }] };
    assert.deepEqual(readAvailability(slots, "Europe/Warsaw", NOON).openDays, ["2027-01-05"]);
    assert.deepEqual(readAvailability(slots, "Pacific/Auckland", NOON).openDays, ["2027-01-06"]);
  });

  it("drops times that have passed and sorts the rest", () => {
    const { days, openDays } = readAvailability(
      { "2027-01-04": [{ start: "2027-01-04T15:00:00Z" }, { start: "2027-01-04T11:00:00Z" }, { start: "2027-01-04T13:00:00Z" }] },
      "UTC",
      NOON,
    );
    assert.deepEqual(openDays, ["2027-01-04"]);
    assert.deepEqual(days["2027-01-04"].map(({ hour }) => hour), [13, 15]);
  });

  it("has no open days when Cal returns none", () => {
    assert.deepEqual(readAvailability({}, "UTC", NOON).openDays, []);
  });

  it("fills an hour only when every start in it is open", () => {
    const at = (hour: number, minute: number) => ({ start: 0, hour, minute });
    assert.equal(getBucketFill([at(10, 0), at(10, 30)], { from: 10, hours: 1 }, 30), "all");
    assert.equal(getBucketFill([at(10, 0)], { from: 10, hours: 1 }, 30), "some");
    assert.equal(getBucketFill([at(11, 0)], { from: 10, hours: 1 }, 30), "none");
  });

  it("folds long days into two-hour squares", () => {
    assert.equal(getHourBuckets({ firstHour: 10, lastHour: 17 }).length, 8);
    const night = getHourBuckets({ firstHour: 1, lastHour: 23 });
    assert.equal(night.length, 12);
    assert.deepEqual(night[0], { from: 0, hours: 2 });
  });
});

describe("labels", () => {
  it("keeps the calendar date whatever the zone", () => {
    assert.equal(formatDay("2027-01-04"), "Mon, Jan 4");
    assert.equal(formatDay("2027-01-04", "long"), "Monday, January 4");
  });

  it("says AM or PM once when both ends share it", () => {
    const start = Date.parse("2027-01-04T10:00:00Z");
    assert.equal(formatTimeRange(start, 30, "UTC", false), "10:00 – 10:30");
    assert.equal(formatTimeRange(start, 30, "UTC", true), "10:00 – 10:30 AM");
    assert.equal(formatTimeRange(Date.parse("2027-01-04T11:45:00Z"), 30, "UTC", true), "11:45 AM – 12:15 PM");
  });
});
