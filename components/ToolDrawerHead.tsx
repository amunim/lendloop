"use client";

import type { ReactNode } from "react";
import { CatIcon, DrawerHead, ToolStatus } from "@/components/ui";
import { CATEGORY_LABELS } from "@/lib/format";
import type { avail } from "@/lib/loans";

type Tool = Parameters<typeof avail>[0] & { name: string; category: string; condition: string };

/** A tool's drawer head on every page: its shelf icon, name, "Shelf · condition", and what it is doing now. */
export function ToolDrawerHead({ tool, side, onClose }: { tool: Tool; side?: ReactNode; onClose: () => void }) {
  return <DrawerHead icon={<CatIcon cat={tool.category} lg />} title={tool.name} sub={`${CATEGORY_LABELS[tool.category]} · ${tool.condition}`}
    side={side ?? <ToolStatus tool={tool} />} onClose={onClose} />;
}
