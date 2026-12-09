import { setTimeout as delay } from 'timers/promises';

export type RateLimiter = () => Promise<void>;

export function createRateLimiter(requestsPerSecond: number, burst = 1): RateLimiter {
  const intervalMs = 1000 / requestsPerSecond;
  const burstToleranceMs = (burst - 1) * intervalMs;
  let theoreticalSlotAt = 0;

  return async (): Promise<void> => {
    const now = Date.now();
    const slotAt = Math.max(now, theoreticalSlotAt - burstToleranceMs);
    theoreticalSlotAt = Math.max(theoreticalSlotAt, now) + intervalMs;
    if (slotAt > now) await delay(slotAt - now);
  };
}
