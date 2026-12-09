/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as automation from "../automation.js";
import type * as borrowers from "../borrowers.js";
import type * as crons from "../crons.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_availability from "../lib/availability.js";
import type * as lib_constants from "../lib/constants.js";
import type * as lib_counters from "../lib/counters.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_jwt from "../lib/jwt.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_loans from "../lib/loans.js";
import type * as lib_schedule from "../lib/schedule.js";
import type * as lib_standing from "../lib/standing.js";
import type * as lib_ties from "../lib/ties.js";
import type * as lib_writes from "../lib/writes.js";
import type * as loans from "../loans.js";
import type * as migrations from "../migrations.js";
import type * as notify from "../notify.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  automation: typeof automation;
  borrowers: typeof borrowers;
  crons: typeof crons;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/availability": typeof lib_availability;
  "lib/constants": typeof lib_constants;
  "lib/counters": typeof lib_counters;
  "lib/dates": typeof lib_dates;
  "lib/jwt": typeof lib_jwt;
  "lib/limits": typeof lib_limits;
  "lib/loans": typeof lib_loans;
  "lib/schedule": typeof lib_schedule;
  "lib/standing": typeof lib_standing;
  "lib/ties": typeof lib_ties;
  "lib/writes": typeof lib_writes;
  loans: typeof loans;
  migrations: typeof migrations;
  notify: typeof notify;
  tools: typeof tools;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
