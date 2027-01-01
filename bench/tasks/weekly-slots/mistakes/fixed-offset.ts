type Rule = { weekday: number; start: string; minutes: number; timeZone: string; closed: string[] };
type Slot = { start: string; end: string };
const HOUR = 3_600_000;

/** Reads the local date and time of an instant. */
function localTime(instant: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(instant);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year")}-${read("month")}-${read("day")}T${read("hour")}:${read("minute")}`;
}

/** Uses the winter time all year. */
export function weeklySlots(rule: Rule, from: string, to: string): Slot[] {
  const [first, last] = [Date.parse(from), Date.parse(to)];
  if (first > last) throw new RangeError("The period ends before it starts.");
  const slots: Slot[] = [];
  for (let day = Math.floor(first / (24 * HOUR)) - 1; day * 24 * HOUR <= last + 24 * HOUR; day += 1) {
    const date = new Date(day * 24 * HOUR).toISOString().slice(0, 10);
    const weekday = new Date(day * 24 * HOUR).getUTCDay() || 7;
    if (weekday !== rule.weekday || rule.closed.includes(date)) continue;
    const wanted = `${date}T${rule.start}`;
    const guess = Date.parse(`${wanted}:00Z`);
    const start = guess - (Date.parse(`${localTime(Date.parse("2027-01-15T12:00:00Z"), rule.timeZone)}:00Z`) - Date.parse("2027-01-15T12:00:00Z"));
    if (start === undefined) continue;
    const end = start + rule.minutes * 60_000;
    if (start >= first && end <= last) slots.push({ start: new Date(start).toISOString(), end: new Date(end).toISOString() });
  }
  return slots;
}
