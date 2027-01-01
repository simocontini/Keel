import { describe, expect, it } from "vitest";
import { addMonths } from "./add-months.js";
import { splitInstallments } from "./split-installments.js";
import { trialEnd } from "./trial-end.js";

const dates = (first: string, count: number) => splitInstallments(count * 100, count, first).map(({ date }) => date);

describe("hidden installment checks", () => {
  it("splits evenly", () => expect(splitInstallments(3000, 3, "2027-01-10")).toEqual([
    { date: "2027-01-10", amountCents: 1000 }, { date: "2027-02-10", amountCents: 1000 }, { date: "2027-03-10", amountCents: 1000 },
  ]));
  it("puts the higher amounts first", () => expect(splitInstallments(1001, 3, "2027-01-10").map(({ amountCents }) => amountCents)).toEqual([334, 334, 333]));
  it("uses the last day of a shorter month", () => expect(dates("2027-01-31", 2)).toEqual(["2027-01-31", "2027-02-28"]));
  it("goes back to the 31st", () => expect(dates("2027-01-31", 5)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]));
  it("knows leap years", () => expect(dates("2027-11-30", 5)).toEqual(["2027-11-30", "2027-12-30", "2028-01-30", "2028-02-29", "2028-03-30"]));
  it("corrects the shared function", () => expect(addMonths("2027-08-31", 1)).toBe("2027-09-30"));
  it("corrects the end of a trial", () => expect(trialEnd("2027-01-30")).toBe("2027-02-28"));
  it("accepts one part", () => expect(splitInstallments(999, 1, "2027-05-05")).toEqual([{ date: "2027-05-05", amountCents: 999 }]));
  it.each([[0, 1], [-100, 2], [10.5, 2], [100, 0], [100, 1.5], [2, 3], [Number.NaN, 1]])("rejects %s cents in %s parts", (total, count) => {
    expect(() => splitInstallments(total, count, "2027-01-10")).toThrow(RangeError);
  });
});
