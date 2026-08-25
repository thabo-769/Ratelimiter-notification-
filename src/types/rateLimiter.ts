export interface RateLimiter {
  allow(key: string): boolean;

  getRemainingTokens?(key: string): number;
}

export interface RateLimiterOptions {
  maxRequests: number;
  windowSeconds: number;
  getTime?: () => number;
  idleTtlSeconds?: number;
}
