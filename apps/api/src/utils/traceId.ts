import { randomBytes } from "node:crypto";

const TRACE_ID_PATTERN = /^[\w-]{6,64}$/;

/** Keeps a caller's `x-trace-id` when it is well formed, so one trace spans both systems. */
export const traceIdFor = (header: string | string[] | undefined) =>
  typeof header === "string" && TRACE_ID_PATTERN.test(header)
    ? header
    : `trc_${randomBytes(8).toString("hex")}`;
