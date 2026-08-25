import { RateLimiter, RateLimiterOptions } from '../types/rateLimiter';

export interface TokenBucketOptions extends RateLimiterOptions {
  capacity?: number;
  refillRatePerSecond: number;
}

export class TokenBucketLimiter implements RateLimiter {
  private capacity: number;
  private refillRate: number;
  private getTime: () => number;
  private idleTtlMs: number;
  private store: Map<string, { tokens: number; lastRefill: number }> = new Map();

  constructor(options: TokenBucketOptions) {
    this.capacity = options.capacity || options.maxRequests;
    this.refillRate = options.refillRatePerSecond;
    this.getTime = options.getTime || (() => Date.now());
    this.idleTtlMs = (options.idleTtlSeconds || options.windowSeconds * 2) * 1000;
  }

  public allow(key: string): boolean {
    const now = this.getTime();
    this.maybeCleanup(now);

    let bucket = this.store.get(key);
    if (!bucket) {
      bucket = { tokens: this.capacity, lastRefill: now };
      this.store.set(key, bucket);
    }

    const elapsedSeconds = (now - bucket.lastRefill) / 1000;
    if (elapsedSeconds > 0) {
      const generatedTokens = elapsedSeconds * this.refillRate;
      bucket.tokens = Math.min(this.capacity, bucket.tokens + generatedTokens);
      bucket.lastRefill = now;
    }

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return true;
    }

    return false;
  }

  public getRemainingTokens(key: string): number {
    const now = this.getTime();
    const bucket = this.store.get(key);
    if (!bucket) {
      return this.capacity;
    }
    const elapsedSeconds = (now - bucket.lastRefill) / 1000;
    const tokens = Math.min(this.capacity, bucket.tokens + elapsedSeconds * this.refillRate);
    return Math.floor(tokens);
  }

  public cleanupIdleKeys(currentTime?: number): void {
    const now = currentTime !== undefined ? currentTime : this.getTime();
    for (const [key, bucket] of this.store.entries()) {
      if (now - bucket.lastRefill > this.idleTtlMs) {
        this.store.delete(key);
      }
    }
  }

  private maybeCleanup(now: number): void {
    if (this.store.size > 1000) {
      this.cleanupIdleKeys(now);
    }
  }
}
