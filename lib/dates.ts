// Dates as people read them. ISO days (YYYY-MM-DD) are UTC, like the server; timestamps show in the viewer's zone.
import { daysBetween, todayUtc } from "@/convex/lib/dates";
import { plural } from "./format";

/** "9 Dec, 14:32" in the viewer's time zone: when something happened, on every timeline and log. */
export const stamp = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const when = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** How long ago, short: "5m", "3h", "2d", "1w". */
export function age(ms: number) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 60) return `${m}m`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h`;
  if (m < 60 * 24 * 14) return `${Math.round(m / 1440)}d`;
  return `${Math.round(m / 10080)}w`;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const parseDay = (iso: string) => new Date(iso + "T00:00:00Z");
export const shortDate = (iso: string) => { const d = parseDay(iso); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const dayRange = (a: string, b: string) => {
  const x = parseDay(a), y = parseDay(b);
  if (a === b) return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
  return x.getUTCMonth() === y.getUTCMonth() ? `${x.getUTCDate()}–${y.getUTCDate()} ${MONTHS[y.getUTCMonth()]}` : `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}–${y.getUTCDate()} ${MONTHS[y.getUTCMonth()]}`;
};

/** Days from today to an ISO day: negative when it has passed. */
export const daysUntil = (iso: string) => daysBetween(todayUtc(), iso);

/** "Due tomorrow", "3 days late". */
export function dueText(iso: string) {
  const d = daysUntil(iso);
  if (d < 0) return `${plural(-d, "day")} late`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  return `Due in ${d} days`;
}
