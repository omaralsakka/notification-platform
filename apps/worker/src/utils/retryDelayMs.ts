/** Same curve as the simulation: base·2^(n−1) plus up to half a base of jitter. */
export const retryDelayMs = (attemptsMade: number, baseDelayMs: number, random = Math.random) =>
  Math.round(baseDelayMs * 2 ** (attemptsMade - 1) + random() * 0.5 * baseDelayMs);
