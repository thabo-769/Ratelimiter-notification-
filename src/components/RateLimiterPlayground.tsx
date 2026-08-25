import React, { useState, useMemo } from 'react';
import { SlidingWindowLimiter } from '../rateLimiter/SlidingWindowLimiter';
import { TokenBucketLimiter } from '../rateLimiter/TokenBucketLimiter';
import { Play, RotateCcw, Clock, CheckCircle2, XCircle, Activity, List } from 'lucide-react';
import { AnalyticsDashboard } from './AnalyticsDashboard';

interface RequestLog {
  id: string;
  key: string;
  timestamp: string;
  allowed: boolean;
  remaining: number;
}

export const RateLimiterPlayground: React.FC = () => {
  const [maxRequests, setMaxRequests] = useState<number>(5);
  const [windowSeconds, setWindowSeconds] = useState<number>(10);
  const [policyType, setPolicyType] = useState<'sliding' | 'token'>('sliding');
  const [selectedKey, setSelectedKey] = useState<string>('api_key_alpha');
  const [logs, setLogs] = useState<RequestLog[]>([]);
  const [simulatedTime, setSimulatedTime] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'log' | 'analytics'>('log');

  const limiter = useMemo(() => {
    if (policyType === 'sliding') {
      return new SlidingWindowLimiter({
        maxRequests,
        windowSeconds,
        getTime: () => Date.now() + simulatedTime,
      });
    } else {
      return new TokenBucketLimiter({
        maxRequests,
        windowSeconds,
        refillRatePerSecond: maxRequests / windowSeconds,
        getTime: () => Date.now() + simulatedTime,
      });
    }
  }, [maxRequests, windowSeconds, policyType, simulatedTime]);

  const [clientStatuses, setClientStatuses] = useState<Record<string, { allowedCount: number; blockedCount: number }>>({
    'api_key_alpha': { allowedCount: 0, blockedCount: 0 },
    'real': { allowedCount: 0, blockedCount: 0 },
    'user_alex_smith': { allowedCount: 0, blockedCount: 0 },
  });

  const handleSendRequest = (key: string) => {
    const allowed = limiter.allow(key);
    const remaining = limiter.getRemainingTokens ? limiter.getRemainingTokens(key) : 0;
    
    const newLog: RequestLog = {
      id: Math.random().toString(36).substring(2, 9),
      key,
      timestamp: new Date().toLocaleTimeString(),
      allowed,
      remaining,
    };

    setLogs((prev) => [newLog, ...prev.slice(0, 19)]);
    setClientStatuses((prev) => {
      const current = prev[key] || { allowedCount: 0, blockedCount: 0 };
      return {
        ...prev,
        [key]: {
          allowedCount: current.allowedCount + (allowed ? 1 : 0),
          blockedCount: current.blockedCount + (allowed ? 0 : 1),
        },
      };
    });
  };

  const handleBurst = (key: string, count: number) => {
    for (let i = 0; i < count; i++) {
      handleSendRequest(key);
    }
  };

  const handleAdvanceTime = (seconds: number) => {
    setSimulatedTime((prev) => prev + seconds * 1000);
  };

  const handleReset = () => {
    setLogs([]);
    setSimulatedTime(0);
    setClientStatuses({
      'api_key_alpha': { allowedCount: 0, blockedCount: 0 },
      'real': { allowedCount: 0, blockedCount: 0 },
      'user_alex_smith': { allowedCount: 0, blockedCount: 0 },
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Rate Limiter Configuration
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Policy Algorithm</label>
              <select
                value={policyType}
                onChange={(e) => setPolicyType(e.target.value as 'sliding' | 'token')}
                className="w-full text-sm rounded-lg border-slate-300 border px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="sliding">Sliding Window Policy (Part 1 Core)</option>
                <option value="token">Token Bucket Policy (Bonus)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Max Requests (N)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxRequests}
                  onChange={(e) => setMaxRequests(parseInt(e.target.value) || 1)}
                  className="w-full text-sm rounded-lg border-slate-300 border px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Window (Seconds W)</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={windowSeconds}
                  onChange={(e) => setWindowSeconds(parseInt(e.target.value) || 1)}
                  className="w-full text-sm rounded-lg border-slate-300 border px-3 py-2"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Sim Time Offset: {simulatedTime / 1000}s
              </span>
              <button
                onClick={() => handleAdvanceTime(5)}
                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-2.5 py-1.5 rounded-lg transition-colors"
              >
                +5s Time Leap
              </button>
            </div>

            <button
              onClick={handleReset}
              className="w-full mt-2 flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2 rounded-xl text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Client Key Isolation Test
          </h2>
          <p className="text-xs text-slate-500">
            Different client keys (API keys or user IDs) are limited independently. Test isolation by hammering one key and verifying others remain unthrottled.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.keys(clientStatuses).map((key) => {
              const status = clientStatuses[key];
              const remaining = limiter.getRemainingTokens ? limiter.getRemainingTokens(key) : maxRequests;
              return (
                <div key={key} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="font-mono text-xs font-semibold text-slate-800 bg-white px-2 py-1 rounded border border-slate-200">
                      {key}
                    </span>
                    <span className="text-xs bg-blue-100 text-blue-700 font-medium px-2 py-0.5 rounded-full">
                      {remaining} / {maxRequests} left
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 flex justify-between">
                    <span>Allowed: <strong className="text-emerald-600">{status.allowedCount}</strong></span>
                    <span>Throttled: <strong className="text-rose-600">{status.blockedCount}</strong></span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <button
                      onClick={() => handleSendRequest(key)}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-1.5 px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Send Request
                    </button>
                    <button
                      onClick={() => handleBurst(key, maxRequests + 2)}
                      className="w-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium py-1.5 px-3 rounded-lg text-xs transition-colors"
                    >
                      Trigger Burst ({maxRequests + 2} reqs)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Live Request Execution Log</h2>
        {logs.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            No requests sent yet. Click "Send Request" or "Trigger Burst" above to test the rate limiter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Client Key</th>
                  <th className="pb-3 font-semibold">Timestamp</th>
                  <th className="pb-3 font-semibold">Remaining Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3">
                      {log.allowed ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-sans font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> ALLOWED (200 OK)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full font-sans font-medium">
                          <XCircle className="w-3.5 h-3.5" /> THROTTLED (429 Too Many Requests)
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-slate-800">{log.key}</td>
                    <td className="py-3 text-slate-500">{log.timestamp}</td>
                    <td className="py-3 text-slate-600">{log.remaining} tokens</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
