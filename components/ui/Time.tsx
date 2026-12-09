"use client";

import { age, stamp } from "@/lib/dates";

/** A timestamp: "9 Dec, 14:32", with how long ago on hover. */
export const When = ({ at }: { at: number }) => (
  <time dateTime={new Date(at).toISOString()} title={`${age(at)} ago`} suppressHydrationWarning>{stamp(at)}</time>
);
