import { defineApp } from "convex/server";
import rateLimiter from "@convex-dev/rate-limiter/convex.config";

// The rate limiter keeps its buckets in Convex tables, written in the caller's transaction: no Redis.
const app = defineApp();
app.use(rateLimiter);
export default app;
