import { ConvexError } from "convex/values";

export function errorMessage(e: unknown): string {
  if (e instanceof ConvexError) return String(e.data);
  return "Something went wrong. Please try again.";
}

export const CATEGORY_LABELS: Record<string, string> = {
  "power-tools": "Power tools",
  "hand-tools": "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  cleaning: "Cleaning",
  other: "Other",
};
export const CONDITIONS = ["new", "good", "fair", "worn"] as const;
export const CATEGORIES = Object.keys(CATEGORY_LABELS);

/** "1 day", "3 days". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
