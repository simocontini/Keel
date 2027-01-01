/**
 * Moves a date forward by whole months.
 * @param date date as YYYY-MM-DD
 * @param months months to add, zero or more
 * @returns date as YYYY-MM-DD
 */
export function addMonths(date: string, months: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCMonth(moved.getUTCMonth() + months);
  return moved.toISOString().slice(0, 10);
}
