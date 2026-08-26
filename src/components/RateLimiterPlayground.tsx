import React from 'react';
import { Play, RotateCcw, Clock, CheckCircle2, XCircle, Zap, List } from 'lucide-react';
import { RequestLog } from '../types/analytics';

interface RateLimiterPlaygroundProps {
  maxRequests: number;
  setMaxRequests: (n: number) => void;
  windowSeconds: number;
  setWindowSeconds: (n: number) => void;
  policyType: 'sliding' | 'token';
  setPolicyType: (p: 'sliding' | 'token') => void;
  clientKeys: string[];
  perKey: Record<string, { allowedCount: number; blockedCount: number }>;
  simulatedTimeMs: number;
  onAdvanceTime: (seconds: number) => void;
  onSendRequest: (key: string) => void;
  onBurst: (key: string, count: number) => void;
  onReset: () => void;
  logs: RequestLog[];
}

export const RateLimiterPlayground: React.FC<RateLimiterPlaygroundProps> = ({
  maxRequests,
  setMaxRequests,
  windowSeconds,
  setWindowSeconds,
  policyType,
  setPolicyType,
  clientKeys,
  perKey,
  simulatedTimeMs,
  onAdvanceTime,
  onSendRequest,
  onBurst,
  onReset,
  logs,
}) => {
  const burstSize = maxRequests + 2;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Rate Limiter Configuration</h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Policy Algorithm</label>
              <select
                value={policyType}
                onChange={(e) => setPolicyType(e.target.value as 'sliding' | 'token')}
                className="w-full text-sm rounded-lg border-slate-300 border px-3 py-2 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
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
                  onChange={(e) => setMaxRequests(parseInt(e.target.value, 10) || 1)}
                  className="w-full text-sm rounded-lg border-slate-300 border px-3 py-2 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Window (Seconds W)</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={windowSeconds}
                  onChange={(e) => setWindowSeconds(parseInt(e.target.value, 10) || 1)}
                  className="w-full text-sm rounded-lg border-slate-300 border px-3 py-2 bg-white"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Sim Time Offset: {simulatedTimeMs / 1000}s
              </span>
              <button
                onClick={() => onAdvanceTime(5)}
                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-2.5 py-1.5 rounded-lg transition-colors"
              >
                +5s Time Leap
              </button>
            </div>

            <button
              onClick={onReset}
              className="w-full mt-2 flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2 rounded-xl text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>
        </div>
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Client Key Isolation Test</h2>
          <p className="text-xs text-slate-500">
            Different client keys (API keys or user IDs) are limited independently. Test isolation by hammering one
            key and verifying others remain unthrottled.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {clientKeys.map((key) => {
              const status = perKey[key] || { allowedCount: 0, blockedCount: 0 };
              const remaining = Math.max(0, maxRequests - status.allowedCount);
              return (
                <div key={key} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="font-mono text-xs font-semibold text-slate-800 bg-white px-2 py-1 rounded border border-slate-200">
                      {key}
                    </span>
                    <span className="text-xs bg-blue-100 text-blue-700 font-medium px-2 py-0.5 rounded-full">
                      {remaining} / {maxRequests} left this window
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 flex justify-between">
                    <span>
                      Allowed: <strong className="text-emerald-600">{status.allowedCount}</strong>
                    </span>
                    <span>
                      Throttled: <strong className="text-rose-600">{status.blockedCount}</strong>
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <button
                      onClick={() => onSendRequest(key)}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-1.5 px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Send Request
                    </button>
                    <button
                      onClick={() => onBurst(key, burstSize)}
                      className="w-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium py-1.5 px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" /> Trigger Burst ({burstSize} reqs)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Live Request Execution Log</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <List className="w-4 h-4" /> {logs.length} requests recorded
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            No requests sent yet. Click &quot;Send Request&quot; or &quot;Trigger Burst&quot; above to test the rate
            limiter.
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
                  <th className="pb-3 font-semibold">Source</th>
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
                          <XCircle className="w-3.5 h-3.5" /> THROTTLED (429)
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-slate-800">{log.key}</td>
                    <td className="py-3 text-slate-500">{new Date(log.ts).toLocaleTimeString()}</td>
                    <td className="py-3 text-slate-600">{log.remaining} left</td>
                    <td className="py-3 text-slate-400">{log.burstId ? 'Burst' : 'Manual'}</td>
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

export default RateLimiterPlayground;