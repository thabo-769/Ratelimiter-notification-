import { describe, it, expect, beforeEach } from 'vitest';
import { SlidingWindowLimiter } from '../rateLimiter/SlidingWindowLimiter';
import { TokenBucketLimiter } from '../rateLimiter/TokenBucketLimiter';

describe('SlidingWindowLimiter', () => {
  let currentTime = 1000000;
  const mockGetTime = () => currentTime;

  let limiter: SlidingWindowLimiter;

  beforeEach(() => {
    currentTime = 1000000;
    limiter = new SlidingWindowLimiter({
      maxRequests: 3,
      windowSeconds: 10,
      getTime: mockGetTime,
      idleTtlSeconds: 30,
    });
  });

  it('should allow the first request', () => {
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.getRemainingTokens('client_1')).toBe(2);
  });

  it('should allow up to maxRequests within the window and block subsequent requests', () => {
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(false);
  });

  it('should isolate limits between different keys', () => {
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(false);

    expect(limiter.allow('client_2')).toBe(true);
    expect(limiter.getRemainingTokens('client_2')).toBe(2);
  });

  it('should slide the window correctly as time advances', () => {
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(true);
    expect(limiter.allow('client_1')).toBe(false);

    currentTime += 5000;
    expect(limiter.allow('client_1')).toBe(false);

    currentTime += 5001;
    expect(limiter.allow('client_1')).toBe(true);
  });

  it('should clean up idle keys to prevent memory leaks', () => {
    limiter.allow('client_stale');
    limiter.allow('client_active');

    expect(limiter.getStoreSize()).toBe(2);

    currentTime += 35000;

    limiter.allow('client_active');

    limiter.cleanupIdleKeys(currentTime);

    expect(limiter.getStoreSize()).toBe(1);
  });
});

describe('TokenBucketLimiter (Bonus Policy)', () => {
  it('should refill tokens over time and limit burst traffic', () => {
    let currentTime = 0;
    const limiter = new TokenBucketLimiter({
      maxRequests: 2,
      windowSeconds: 1,
      refillRatePerSecond: 2,
      getTime: () => currentTime,
    });

    expect(limiter.allow('user_1')).toBe(true);
    expect(limiter.allow('user_1')).toBe(true);
    expect(limiter.allow('user_1')).toBe(false);

    currentTime = 500;
    expect(limiter.allow('user_1')).toBe(true);
    expect(limiter.allow('user_1')).toBe(false);
  });
});
