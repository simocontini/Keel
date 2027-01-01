/** Counts each date from the previous one. */
export function splitInstallments(totalCents: number, count: number, firstDate: string): { date: string; amountCents: number }[] {
  if (!Number.isInteger(totalCents) || !Number.isInteger(count) || count < 1 || totalCents < count) throw new RangeError("Invalid total or count.");
  const [year = 0, month = 0, day = 0] = firstDate.split("-").map(Number);
  const low = Math.floor(totalCents / count);
  const parts: { date: string; amountCents: number }[] = [];
  let current = day;
  for (let index = 0; index < count; index += 1) {
    const last = new Date(Date.UTC(year, month + index, 0)).getUTCDate();
    const due = Math.min(current, last);
    current = due;
    parts.push({ date: new Date(Date.UTC(year, month - 1 + index, due)).toISOString().slice(0, 10), amountCents: low + (index < totalCents % count ? 1 : 0) });
  }
  return current > 0 ? parts : [];
}
