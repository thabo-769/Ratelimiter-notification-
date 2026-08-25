import { RateLimiter, RateLimiterOptions } from '../types/rateLimiter';

export class SlidingWindowLimiter implements RateLimiter {
  private maxRequests: number;
  private windowMs: number;
  private getTime: () => number;
  private idleTtlMs: number;
  private store: Map<string, { timestamps: number[]; lastAccess: number }> = new Map();

  constructor(options: RateLimiterOptions) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowSeconds * 1000;
    this.getTime = options.getTime || (() => Date.now());
    this.idleTtlMs = (options.idleTtlSeconds || options.windowSeconds * 2) * 1000;
  }

  public allow(key: string): boolean {
    const now = this.getTime();
    const windowStart = now - this.windowMs;

    this.maybeCleanup(now);

    let record = this.store.get(key);
    if (!record) {
      record = { timestamps: [], lastAccess: now };
      this.store.set(key, record);
    }

    record.lastAccess = now;
    record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

    if (record.timestamps.length >= this.maxRequests) {
      return false;
    }

    record.timestamps.push(now);
    return true;
  }

  public getRemainingTokens(key: string): number {
    const now = this.getTime();
    const windowStart = now - this.windowMs;
    const record = this.store.get(key);
    
    if (!record) {
      return this.maxRequests;
    }

    const validTimestamps = record.timestamps.filter((ts) => ts > windowStart);
    return Math.max(0, this.maxRequests - validTimestamps.length);
  }

  public cleanupIdleKeys(currentTime?: number): void {
    const now = currentTime !== undefined ? currentTime : this.getTime();
    for (const [key, record] of this.store.entries()) {
      if (now - record.lastAccess > this.idleTtlMs) {
        this.store.delete(key);
      }
    }
  }

  private maybeCleanup(now: number): void {
    if (this.store.size > 1000) {
      this.cleanupIdleKeys(now);
    }
  }

  public getStoreSize(): number {
    return this.store.size;
  }
}
