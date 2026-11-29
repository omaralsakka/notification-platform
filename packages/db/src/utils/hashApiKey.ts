import { createHash } from "node:crypto";

/** Keys are stored as sha256 hashes; the plain key only exists in the caller's config. */
export const hashApiKey = (apiKey: string) => createHash("sha256").update(apiKey).digest("hex");
