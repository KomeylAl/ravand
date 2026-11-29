/**
 * Rate limiting with a Redis-compatible shape.
 *
 * The default driver is in-process (correct for a single Node instance).
 * Swap `driver` for a Redis-backed implementation in production clustering —
 * the call sites do not change.
 */

export interface RateLimitStore {
  increment(key: string, ttlMs: number): Promise<{ count: number; resetAt: number }>;
}

class MemoryStore implements RateLimitStore {
  private buckets = new Map<string, { count: number; resetAt: number }>();

  async increment(key: string, ttlMs: number) {
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      const bucket = { count: 1, resetAt: now + ttlMs };
      this.buckets.set(key, bucket);
      this.prune(now);
      return bucket;
    }
    existing.count += 1;
    return existing;
  }

  private prune(now: number) {
    if (this.buckets.size < 5000) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}

const globalForRateLimit = globalThis as unknown as { rateLimitStore?: RateLimitStore };
export const driver: RateLimitStore = (globalForRateLimit.rateLimitStore ??= new MemoryStore());

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: number };

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const { count, resetAt } = await driver.increment(`rl:${key}`, windowMs);
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}
