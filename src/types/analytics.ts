export interface RequestLog {
  id: string;
  key: string;
  ts: number;
  allowed: boolean;
  remaining: number;
  burstId?: string;
}

export interface BurstRun {
  id: string;
  key: string;
  ts: number;
  sent: number;
  allowed: number;
  blocked: number;
  durationMs: number;
}

export type TimeFilter = 'last5' | 'last15' | 'last1h' | 'today' | 'all';

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}