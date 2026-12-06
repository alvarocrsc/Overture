import { setTimeout as delay } from 'timers/promises';

export type RateLimiter = () => Promise<void>;

export function createRateLimiter(requestsPerSecond: number): RateLimiter {
  const intervalMs = 1000 / requestsPerSecond;
  let nextSlotAt = 0;

  return async (): Promise<void> => {
    const now = Date.now();
    const slotAt = Math.max(now, nextSlotAt);
    nextSlotAt = slotAt + intervalMs;
    if (slotAt > now) await delay(slotAt - now);
  };
}
