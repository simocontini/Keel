import { addMonths } from "./add-months.js";

/**
 * Tells when a free trial ends.
 * @param start first day as YYYY-MM-DD
 * @returns last day as YYYY-MM-DD, one month later
 */
export function trialEnd(start: string): string {
  return addMonths(start, 1);
}
