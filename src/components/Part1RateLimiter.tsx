import React, { useMemo, useState } from 'react';
import { SlidingWindowLimiter } from '../rateLimiter/SlidingWindowLimiter';
import { TokenBucketLimiter } from '../rateLimiter/TokenBucketLimiter';
import { RequestLog, BurstRun, uid } from '../types/analytics';
import { Overview } from './Overview';
import { RateLimiterPlayground } from './RateLimiterPlayground';
import { RateLimiterAnalytics } from './RateLimiterAnalytics';
import { TestResultsView } from './TestResultsView';

export type Part1Tab = 'overview' | 'console' | 'analytics' | 'results';

const CLIENT_KEYS = ['api_key_alpha', 'user_alex_smith', 'real'];

const TAB_ITEMS: { key: Part1Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'console', label: 'Test Console' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'results', label: 'Results' },
];

export const Part1RateLimiter: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Part1Tab>('console');

  const [maxRequests, setMaxRequests] = useState<number>(5);
  const [windowSeconds, setWindowSeconds] = useState<number>(10);
  const [policyType, setPolicyType] = useState<'sliding' | 'token'>('sliding');
  const [simulatedTime, setSimulatedTime] = useState<number>(0);
  const [logs, setLogs] = useState<RequestLog[]>([]);
  const [bursts, setBursts] = useState<BurstRun[]>([]);

  const now = Date.now() + simulatedTime;

  const limiter = useMemo(() => {
    const getTime = () => Date.now() + simulatedTime;
    if (policyType === 'sliding') {
      return new SlidingWindowLimiter({ maxRequests, windowSeconds, getTime });
    }
    return new TokenBucketLimiter({
      maxRequests,
      windowSeconds,
      refillRatePerSecond: maxRequests / windowSeconds,
      getTime,
    });
  }, [maxRequests, windowSeconds, policyType, simulatedTime]);

  const sendRequest = (key: string, burstId?: string): RequestLog => {
    const allowed = limiter.allow(key);
    const remaining = limiter.getRemainingTokens ? limiter.getRemainingTokens(key) : maxRequests;
    return {
      id: uid(),
      key,
      ts: Date.now() + simulatedTime,
      allowed,
      remaining,
      burstId,
    };
  };

  const handleSendRequest = (key: string) => {
    setLogs((prev) => [sendRequest(key), ...prev].slice(0, 600));
  };

  const handleBurst = (key: string, count: number) => {
    const burstId = uid();
    const startedAt = performance.now();
    const entries: RequestLog[] = [];

    for (let i = 0; i < count; i++) {
      const entry = sendRequest(key, burstId);
      entries.push(entry);
    }

    const durationMs = Math.max(1, performance.now() - startedAt);
    const allowed = entries.filter((e) => e.allowed).length;
    const blocked = entries.length - allowed;

    setLogs((prev) => [...entries, ...prev].slice(0, 600));
    setBursts((prev) =>
      [{ id: burstId, key, ts: Date.now() + simulatedTime, sent: count, allowed, blocked, durationMs }, ...prev].slice(0, 60),
    );
  };

  const handleReset = () => {
    setLogs([]);
    setBursts([]);
    setSimulatedTime(0);
  };

  const handleAdvanceTime = (seconds: number) => {
    setSimulatedTime((prev) => prev + seconds * 1000);
  };

  const perKey = useMemo(() => {
    const statuses: Record<string, { allowedCount: number; blockedCount: number }> = {};
    for (const k of CLIENT_KEYS) statuses[k] = { allowedCount: 0, blockedCount: 0 };
    for (const log of logs) {
      const s = statuses[log.key];
      if (!s) continue;
      if (log.allowed) s.allowedCount += 1;
      else s.blockedCount += 1;
    }
    return statuses;
  }, [logs]);

  return (
    <div>
      <div className="border-b border-slate-200 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4 h-12">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider shrink-0">
            Part 1 · Rate Limiter
          </span>
          <nav className="flex items-center gap-1 overflow-x-auto">
            {TAB_ITEMS.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === item.key
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {activeTab === 'overview' && <Overview activeTab={activeTab} onNavigate={setActiveTab} />}

      {activeTab === 'console' && (
        <RateLimiterPlayground
          maxRequests={maxRequests}
          setMaxRequests={setMaxRequests}
          windowSeconds={windowSeconds}
          setWindowSeconds={setWindowSeconds}
          policyType={policyType}
          setPolicyType={setPolicyType}
          clientKeys={CLIENT_KEYS}
          perKey={perKey}
          simulatedTimeMs={simulatedTime}
          onAdvanceTime={handleAdvanceTime}
          onSendRequest={handleSendRequest}
          onBurst={handleBurst}
          onReset={handleReset}
          logs={logs}
        />
      )}

      {activeTab === 'analytics' && (
        <RateLimiterAnalytics
          logs={logs}
          bursts={bursts}
          maxRequests={maxRequests}
          windowSeconds={windowSeconds}
          clientKeys={CLIENT_KEYS}
          now={now}
        />
      )}

      {activeTab === 'results' && <TestResultsView />}
    </div>
  );
};

export default Part1RateLimiter;