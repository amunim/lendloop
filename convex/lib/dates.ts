import { ConvexError } from "convex/values";
import { MAX_LOAN_DAYS } from "./constants";

/** Today as YYYY-MM-DD in UTC. See docs/DECISIONS.md (timezones). */
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function daysBetween(a: string, b: string): number {
  return Math.round(
    (new Date(`${b}T00:00:00Z`).getTime() -
      new Date(`${a}T00:00:00Z`).getTime()) /
      86_400_000,
  );
}

export function validateRange(start: string, end: string) {
  if (!isValidDate(start) || !isValidDate(end))
    throw new ConvexError("Dates must be valid (YYYY-MM-DD).");
  if (start < todayUtc())
    throw new ConvexError("Start date can't be in the past.");
  if (end < start) throw new ConvexError("End date must be on or after start.");
  if (daysBetween(start, end) + 1 > MAX_LOAN_DAYS)
    throw new ConvexError(`Loans are limited to ${MAX_LOAN_DAYS} days.`);
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return !(aEnd < bStart || aStart > bEnd);
}
