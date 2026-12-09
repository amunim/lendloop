import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, CONDITIONS } from "@/lib/format";
import type { Doc } from "@/convex/_generated/dataModel";

// The static landing page (public/index.html) reads the public catalogue here.
// It gets name + category only; nothing about owners or loans. ?q= searches on the server, with the find bar's filters.
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const q = p.get("q")?.trim();
  const category = CATEGORIES.find((c) => c === p.get("category")) as Doc<"tools">["category"] | undefined;
  const condition = CONDITIONS.find((c) => c === p.get("condition"));
  const [from, to] = [p.get("from") ?? "", p.get("to") ?? ""];
  const dates = DAY.test(from) && DAY.test(to) && from <= to ? { from, to } : {};
  const tools = q
    ? await convex.query(api.tools.searchPublic, { q, category, condition, ...dates })
    : await convex.query(api.tools.listPublic, {});
  return Response.json(
    tools.map(({ name, category }) => ({ name, category })),
    { headers: { "Cache-Control": "public, max-age=30" } },
  );
}
