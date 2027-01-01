import { describe, expect, it } from "vitest";
import { weeklySlots } from "./weekly-slots.js";

const rome = { weekday: 1, start: "09:00", minutes: 60, timeZone: "Europe/Rome", closed: [] as string[] };
const starts = (rule: typeof rome, from: string, to: string) => weeklySlots(rule, `${from}:00.000Z`, `${to}:00.000Z`).map(({ start }) => start.slice(0, 16));

describe("hidden slot checks", () => {
  it("lists each week", () => expect(weeklySlots(rome, "2027-01-04T00:00:00.000Z", "2027-01-12T00:00:00.000Z")).toEqual([
    { start: "2027-01-04T08:00:00.000Z", end: "2027-01-04T09:00:00.000Z" },
    { start: "2027-01-11T08:00:00.000Z", end: "2027-01-11T09:00:00.000Z" },
  ]));
  it("keeps the local time in summer", () => expect(starts(rome, "2027-03-22T00:00", "2027-03-30T00:00")).toEqual(["2027-03-22T08:00", "2027-03-29T07:00"]));
  it("keeps the local time in winter", () => expect(starts(rome, "2027-10-25T00:00", "2027-11-02T00:00")).toEqual(["2027-10-25T07:00", "2027-11-01T08:00"]));
  it("includes both limits", () => expect(starts(rome, "2027-01-04T08:00", "2027-01-04T09:00")).toEqual(["2027-01-04T08:00"]));
  it("leaves out an appointment that starts before or ends after", () => {
    expect(starts(rome, "2027-01-04T08:01", "2027-01-04T10:00")).toEqual([]);
    expect(starts(rome, "2027-01-04T07:00", "2027-01-04T08:59")).toEqual([]);
  });
  it("skips closed days", () => expect(starts({ ...rome, closed: ["2027-01-11"] }, "2027-01-04T00:00", "2027-01-19T00:00")).toEqual(["2027-01-04T08:00", "2027-01-18T08:00"]));
  it("uses the local day east of Greenwich", () => expect(starts({ ...rome, start: "08:00", timeZone: "Pacific/Auckland" }, "2027-01-02T00:00", "2027-01-05T00:00")).toEqual(["2027-01-03T19:00"]));
  it("uses the local day west of Greenwich", () => expect(starts({ ...rome, weekday: 7, start: "22:00", timeZone: "America/Los_Angeles" }, "2027-01-03T00:00", "2027-01-05T00:00")).toEqual(["2027-01-04T06:00"]));
  it("matches closed days with the local date", () => expect(starts({ ...rome, start: "08:00", timeZone: "Pacific/Auckland", closed: ["2027-01-04"] }, "2027-01-02T00:00", "2027-01-05T00:00")).toEqual([]));
  it("has no appointment at a time that does not exist", () => expect(starts({ ...rome, weekday: 7, start: "02:30" }, "2027-03-20T00:00", "2027-04-05T00:00")).toEqual(["2027-03-21T01:30", "2027-04-04T00:30"]));
  it("takes the first of two equal times", () => expect(starts({ ...rome, weekday: 7, start: "02:30" }, "2027-10-30T00:00", "2027-11-01T00:00")).toEqual(["2027-10-31T00:30"]));
  it("measures the length in real time", () => expect(weeklySlots({ ...rome, weekday: 7, start: "01:30", minutes: 120 }, "2027-03-27T00:00:00.000Z", "2027-03-29T00:00:00.000Z")).toEqual([{ start: "2027-03-28T00:30:00.000Z", end: "2027-03-28T02:30:00.000Z" }]));
  it("finds an appointment at local midnight", () => expect(starts({ ...rome, start: "00:00" }, "2027-01-03T22:00", "2027-01-04T12:00")).toEqual(["2027-01-03T23:00"]));
  it("rejects a period that ends before it starts", () => expect(() => weeklySlots(rome, "2027-01-05T00:00:00.000Z", "2027-01-04T00:00:00.000Z")).toThrow(RangeError));
});
