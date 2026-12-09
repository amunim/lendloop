import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { categoryV, conditionV, loanStatusV } from "./lib/constants";
import { availabilityV } from "./lib/availability";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(), // Clerk issuer|subject, set by Convex from the JWT
    name: v.string(),
    email: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
    trustedLender: v.boolean(),
    notificationsSeenAt: v.optional(v.number()), // the bell counts what arrived after this
    listings: v.optional(v.number()), // tools on the shelf, kept by tools.create/remove; > 0 makes them a lender
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_listings", ["listings"])
    .searchIndex("search", { searchField: "name" }),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryV,
    condition: conditionV,
    description: v.string(),
    // Kept in step with the tool's approved loans (lib/availability.syncTool) so lists never read loans per tool.
    booked: v.optional(v.array(v.object({ start: v.string(), end: v.string() }))),
    status: v.optional(availabilityV), // as of the last sync; the daily cron moves "reserved" to "on_loan"
    dueBack: v.optional(v.string()), // end of the first booked range: when an "on_loan" tool is due home
    ownerName: v.optional(v.string()), // owner's first name, for search and the lender sort
    searchText: v.optional(v.string()), // name, description and owner, for the search index
  })
    .index("by_owner", ["ownerId"])
    .index("by_owner_status", ["ownerId", "status", "dueBack"])
    .index("by_name", ["name"])
    .index("by_category", ["category", "name"])
    .index("by_lender", ["ownerName", "name"])
    .index("by_status", ["status"])
    .searchIndex("search", { searchField: "searchText", filterFields: ["category", "condition", "ownerId"] }),

  // A "loan" is a borrow request that moves through a status lifecycle.
  loans: defineTable({
    toolId: v.id("tools"),
    toolName: v.string(), // snapshot: survives the tool being deleted
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(), // YYYY-MM-DD
    endDate: v.string(), // YYYY-MM-DD, inclusive
    status: loanStatusV,
    returnedAt: v.optional(v.number()),
    toolDescription: v.optional(v.string()), // snapshot of the listing's short description at request time
    // Each status the loan reached, when, and the note left with it (request, answer, return). Both sides see notes.
    steps: v.optional(v.array(v.object({ status: loanStatusV, at: v.number(), note: v.optional(v.string()) }))),
    // First names at request time, so lists and search never read users per row.
    ownerName: v.optional(v.string()),
    borrowerName: v.optional(v.string()),
    searchText: v.optional(v.string()), // tool and both names, for the search index
  })
    .index("by_tool", ["toolId"])
    .index("by_tool_status", ["toolId", "status", "startDate"])
    .index("by_borrower", ["borrowerId"])
    .index("by_borrower_status", ["borrowerId", "status", "endDate"])
    .index("by_owner", ["ownerId"])
    .index("by_owner_status", ["ownerId", "status", "endDate"])
    .index("by_pair", ["ownerId", "borrowerId"])
    .index("by_status_end", ["status", "endDate"])
    .searchIndex("search", { searchField: "searchText", filterFields: ["ownerId", "borrowerId", "status"] }),

  // Everyone who has asked to borrow from an owner, with how it went: one row per pair, rebuilt from
  // that pair's loans whenever one of them changes (lib/ties.ts), so Borrowers pages through an index.
  ties: defineTable({
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    name: v.string(),
    last: v.string(), // latest start date
    waiting: v.boolean(), // a request from them waits for an answer
    standing: v.string(), // Reliable, Often late, New...
    loans: v.number(), early: v.number(), onTime: v.number(), late: v.number(), overdue: v.number(), daysLate: v.number(), asked: v.number(),
    note: v.optional(v.string()), // the owner's private note about this borrower; never shown to the borrower
    noteAt: v.optional(v.number()),
  })
    .index("by_pair", ["ownerId", "borrowerId"])
    .index("by_owner", ["ownerId", "last"])
    .index("by_owner_standing", ["ownerId", "standing", "last"])
    .index("by_owner_waiting", ["ownerId", "waiting", "last"])
    .searchIndex("search", { searchField: "name", filterFields: ["ownerId", "standing"] }),

  // Exact totals for fixed filters (a person and a status, a shelf), kept in the same transaction as the write.
  // shortcut: one document per key; shard the hot "all:*" keys if writes ever contend.
  counters: defineTable({ key: v.string(), n: v.number() }).index("by_key", ["key"]),

  // Append-only log of automation results (n8n write-backs + delivery failures).
  // `idempotencyKey` is unique by construction (checked in recordEvent).
  automationEvents: defineTable({
    idempotencyKey: v.string(),
    loanId: v.optional(v.id("loans")),
    kind: v.union(
      v.literal("notification"),
      v.literal("reminder"),
      v.literal("delivery_failed"),
      v.literal("workflow_error"),
    ),
    // pending: claimed by n8n, not yet sent; a claim older than the lease may be taken again.
    status: v.union(v.literal("pending"), v.literal("sent"), v.literal("failed")),
    claimedAt: v.optional(v.number()),
    detail: v.optional(v.string()),
  })
    .index("by_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"])
    .index("by_status", ["status"])
    .searchIndex("search", { searchField: "detail", filterFields: ["status"] }),
});
