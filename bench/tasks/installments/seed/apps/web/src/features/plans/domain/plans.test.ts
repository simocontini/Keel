import { describe, expect, it } from "vitest";
import { addMonths } from "./add-months.js";
import { trialEnd } from "./trial-end.js";

describe("plans", () => {
  it("adds months", () => expect(addMonths("2027-01-15", 2)).toBe("2027-03-15"));
  it("crosses the year", () => expect(addMonths("2027-11-10", 3)).toBe("2028-02-10"));
  it("ends a trial after a month", () => expect(trialEnd("2027-04-02")).toBe("2027-05-02"));
});
