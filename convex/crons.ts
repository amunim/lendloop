import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
// A booked tool becomes "out" on its pick-up day; keep the stored status (used for sorting) in step.
crons.daily("refresh tool availability", { hourUTC: 0, minuteUTC: 1 }, internal.tools.refreshAvailability, {});
// A request nobody answered by its pick-up day expires, and the borrower hears so.
crons.daily("expire unanswered requests", { hourUTC: 0, minuteUTC: 2 }, internal.loans.expireRequests, {});
export default crons;
