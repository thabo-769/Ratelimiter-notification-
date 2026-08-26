import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';
import {
  Activity, CheckCircle2, XCircle, TrendingUp, TrendingDown, Gauge,
  Target, Zap, BarChart3, Flame, Clock, Layers, Inbox,
} from 'lucide-react';
import { RequestLog, BurstRun, TimeFilter } from '../types/analytics';

interface Props {
  logs: RequestLog[];
  bursts: BurstRun[];
  maxRequests: number;
  windowSeconds: number;
  clientKeys: string[];
  now: number;
}

const ALLOWED = '#10b981';
const BLOCKED = '#f43f5e';
const BLUE = '#2563eb';

const FILTERS: { id: TimeFilter; label: string }[] = [
  { id: 'last5', label: 'Last 5 min' },
  { id: 'last15', label: 'Last 15 min' },
  { id: 'last1h', label: 'Last hour' },
  { id: 'today', label: 'Today' },
  { id: 'all', label: 'All Results' },
];

const fmtTime = (ts: number) =>
  new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const fmtDuration = (ms: number) =>
  ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(2)}s`;

const fmtNum = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '0');

function windowStartFor(filter: TimeFilter, now: number): number | null {
  switch (filter) {
    case 'last5':
      return now - 5 * 60 * 1000;
    case 'last15':
      return now - 15 * 60 * 1000;
    case 'last1h':
      return now - 60 * 60 * 1000;
    case 'today': {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    default:
      return null;
  }
}

function makeBins(logs: RequestLog[], start: number, end: number, buckets = 20) {
  const n = Math.max(1, buckets);
  const size = Math.max(1, (end - start) / n);
  const bins = Array.from({ length: n }, (_, i) => ({
    label: fmtTime(start + i * size),
    from: start + i * size,
    to: start + (i + 1) * size,
    Allowed: 0,
    Blocked: 0,
  }));

  for (const l of logs) {
    if (l.ts < start || l.ts > end) continue;
    const idx = Math.min(n - 1, Math.floor((l.ts - start) / size));
    if (l.allowed) bins[idx].Allowed += 1;
    else bins[idx].Blocked += 1;
  }

  return bins;
}

const cardClass = 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5';

export const RateLimiterAnalytics: React.FC<Props> = ({
  logs,
  bursts,
  maxRequests,
  windowSeconds,
  clientKeys,
  now,
}) => {
  const [filter, setFilter] = useState<TimeFilter>('all');
  const [activeClient, setActiveClient] = useState<string>(clientKeys[0] || 'all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, []);

  const filteredLogs = useMemo(() => {
    const start = windowStartFor(filter, now);
    return start === null ? logs : logs.filter((l) => l.ts >= start);
  }, [logs, filter, now]);

  const filteredBursts = useMemo(() => {
    const start = windowStartFor(filter, now);
    return start === null ? bursts : bursts.filter((b) => b.ts >= start);
  }, [bursts, filter, now]);

  const stats = useMemo(() => {
    const total = filteredLogs.length;
    const allowed = filteredLogs.filter((l) => l.allowed).length;
    const blocked = total - allowed;
    const success = total ? (allowed / total) * 100 : 0;
    const rejection = total ? (blocked / total) * 100 : 0;

    let rps = 0;
    if (total > 0) {
      const min = Math.min(...filteredLogs.map((l) => l.ts));
      const max = Math.max(...filteredLogs.map((l) => l.ts));
      const span = max - min;
      rps = span > 0 ? total / (span / 1000) : total;
    }

    return { total, allowed, blocked, success, rejection, rps };
  }, [filteredLogs]);

  const usage = useMemo(() => {
    const winStart = now - windowSeconds * 1000;
    const clientLogs = filteredLogs.filter((l) => l.key === activeClient);
    const count = clientLogs.filter((l) => l.ts >= winStart && l.allowed).length;
    const pct = maxRequests > 0 ? (count / maxRequests) * 100 : 0;
    return { count, pct: Math.min(100, pct), limit: maxRequests };
  }, [filteredLogs, activeClient, now, windowSeconds, maxRequests]);

  const overTime = useMemo(() => {
    if (filteredLogs.length === 0) return [];
    const startFilter = windowStartFor(filter, now);
    const minTs = Math.min(...filteredLogs.map((l) => l.ts));
    const maxTs = Math.max(...filteredLogs.map((l) => l.ts));
    const start = startFilter !== null ? Math.max(startFilter, minTs) : minTs;
    const end = Math.max(now, maxTs);
    return makeBins(filteredLogs, start, end);
  }, [filteredLogs, filter, now]);

  const usageBins = useMemo(() => {
    const clientLogs = filteredLogs.filter((l) => l.key === activeClient);
    if (clientLogs.length === 0) return [];
    const startFilter = windowStartFor(filter, now);
    const minTs = Math.min(...clientLogs.map((l) => l.ts));
    const maxTs = Math.max(...clientLogs.map((l) => l.ts));
    const start = startFilter !== null ? Math.max(startFilter, minTs) : minTs;
    const end = Math.max(now, maxTs);
    const winMs = windowSeconds * 1000;
    return makeBins(clientLogs, start, end).map((b) => ({
      ...b,
      Usage: clientLogs.filter((l) => l.ts >= b.to - winMs && l.ts <= b.to && l.allowed).length,
    }));
  }, [filteredLogs, activeClient, filter, now, windowSeconds]);

  const latestBurst = bursts[0] || null;
  const hasData = filteredLogs.length > 0 || filteredBursts.length > 0;

  const metricCards = [
    { icon: <Activity className="w-5 h-5" />, box: 'bg-blue-50 text-blue-600', label: 'Total Requests', value: String(stats.total), sub: `${fmtNum(stats.rps, 1)} req/sec` },
    { icon: <CheckCircle2 className="w-5 h-5" />, box: 'bg-emerald-50 text-emerald-600', label: 'Allowed Requests', value: String(stats.allowed), sub: `${fmtNum(stats.success, 1)}% of total` },
    { icon: <XCircle className="w-5 h-5" />, box: 'bg-rose-50 text-rose-500', label: 'Blocked Requests', value: String(stats.blocked), sub: `${fmtNum(stats.rejection, 1)}% of total` },
    { icon: <TrendingUp className="w-5 h-5" />, box: 'bg-teal-50 text-teal-600', label: 'Success Rate', value: `${fmtNum(stats.success, 1)}%`, sub: 'requests allowed' },
    { icon: <TrendingDown className="w-5 h-5" />, box: 'bg-orange-50 text-orange-500', label: 'Rejection Rate', value: `${fmtNum(stats.rejection, 1)}%`, sub: '429 responses' },
    { icon: <Gauge className="w-5 h-5" />, box: 'bg-violet-50 text-violet-600', label: 'Current Usage', value: `${usage.count} / ${usage.limit}`, sub: `${fmtNum(usage.pct, 0)}% of limit` },
    { icon: <Target className="w-5 h-5" />, box: 'bg-slate-100 text-slate-700', label: 'Configured Limit', value: String(maxRequests), sub: `per ${windowSeconds}s window` },
    { icon: <Zap className="w-5 h-5" />, box: 'bg-amber-50 text-amber-600', label: 'Requests Per Second', value: fmtNum(stats.rps, 1), sub: 'in selected range' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Part 1 · Analytics</div>
          <h2 className="text-xl font-bold text-slate-900">Rate Limiter Analytics</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live metrics derived from the real rate limiter activity. Send or burst requests in the Test Console to
            see them here.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
          <Clock className="w-4 h-4 text-slate-400 ml-1" />
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === f.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider mr-1">Focus client</span>
        {clientKeys.map((key) => (
          <button
            key={key}
            onClick={() => setActiveClient(key)}
            className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors border ${
              activeClient === key
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonGrid />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {metricCards.map((m) => (
              <div key={m.label} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${m.box}`}>{m.icon}</div>
                  <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide leading-tight">
                    {m.label}
                  </div>
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">{m.value}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{m.sub}</div>
              </div>
            ))}
          </div>

          {!hasData && (
            <div className="flex items-center gap-3 bg-slate-50 border border-dashed border-slate-300 rounded-2xl px-5 py-4 text-slate-500">
              <Inbox className="w-5 h-5 shrink-0" />
              <p className="text-sm">
                <span className="font-semibold text-slate-600">No activity in this range.</span>{' '}
                Generate requests in the Test Console to populate the analytics with real rate-limiter results.
              </p>
            </div>
          )}

          <div className={cardClass}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Requests Over Time</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Allowed vs blocked requests bucketed by time (<span className="font-mono">green</span> allowed,{' '}
                  <span className="font-mono">red</span> blocked).
                </p>
              </div>
              <BarChart3 className="w-5 h-5 text-slate-400" />
            </div>

            {overTime.length === 0 ? (
              <EmptyState text="No requests in the selected range." />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overTime} margin={{ top: 5, right: 12, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gAllowed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={ALLOWED} stopOpacity={0.45} />
                        <stop offset="100%" stopColor={ALLOWED} stopOpacity={0.04} />
                      </linearGradient>
                      <linearGradient id="gBlocked" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={BLOCKED} stopOpacity={0.4} />
                        <stop offset="100%" stopColor={BLOCKED} stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area type="monotone" name="Allowed" dataKey="Allowed" stroke={ALLOWED} strokeWidth={2} fill="url(#gAllowed)" />
                    <Area type="monotone" name="Blocked" dataKey="Blocked" stroke={BLOCKED} strokeWidth={2} fill="url(#gBlocked)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={cardClass}>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-slate-900">Rate Limit Usage</h3>
                <Gauge className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Requests counted in the active {windowSeconds}s window for client{' '}
                <span className="font-mono">{activeClient}</span> vs the configured limit.
              </p>

              {usageBins.length === 0 ? (
                <EmptyState text={`No requests recorded for ${activeClient} in this range.`} />
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={usageBins} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} tickLine={false} axisLine={false} allowDataOverflow />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <ReferenceLine
                        y={maxRequests}
                        stroke={BLOCKED}
                        strokeDasharray="6 4"
                        label={{ value: `Limit (${maxRequests})`, position: 'insideTopRight', fontSize: 11, fill: '#64748b' }}
                      />
                      <Bar name="Allowed usage" dataKey="Usage" fill={BLUE} radius={[4, 4, 0, 0]} barSize={10} />
                      <Bar name="Blocked" dataKey="Blocked" fill={BLOCKED} fillOpacity={0.45} radius={[4, 4, 0, 0]} barSize={10} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <p className="text-[11px] text-slate-400 mt-2">
                When usage reaches the dashed limit line, the rate limiter begins returning 429 for this client.
              </p>
            </div>

            <div className={cardClass}>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-slate-900">Trigger Burst Analytics</h3>
                <Flame className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Summary of the most recent burst test. Burst activity also appears on the graphs above.
              </p>

              {filteredBursts.length === 0 ? (
                <EmptyState text="Run a Trigger Burst in the Test Console to see burst analytics." />
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <BurstStat label="Requests Sent" value={String(latestBurst!.sent)} />
                    <BurstStat label="Requests Allowed" value={String(latestBurst!.allowed)} tone="good" />
                    <BurstStat label="Requests Blocked" value={String(latestBurst!.blocked)} tone="bad" />
                    <BurstStat
                      label="Duration"
                      value={fmtDuration(latestBurst!.durationMs)}
                    />
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    <div className="flex-1">
                      <div className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Success Rate</div>
                      <div className="text-lg font-bold text-emerald-600">
                        {latestBurst!.sent ? fmtNum((latestBurst!.allowed / latestBurst!.sent) * 100, 1) : '0'}%
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Block Rate</div>
                      <div className="text-lg font-bold text-rose-500">
                        {latestBurst!.sent ? fmtNum((latestBurst!.blocked / latestBurst!.sent) * 100, 1) : '0'}%
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Requests / sec</div>
                      <div className="text-lg font-bold text-slate-900">
                        {latestBurst!.durationMs > 0 ? fmtNum(latestBurst!.sent / (latestBurst!.durationMs / 1000), 1) : '0'}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(latestBurst!.ts).toLocaleTimeString()} · key{' '}
                    <span className="font-mono">{latestBurst!.key}</span> · limit {maxRequests}/{windowSeconds}s
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Recent Rate Limiter Tests</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest burst runs recorded from the Test Console, using real allow() results.
                </p>
              </div>
              <Layers className="w-5 h-5 text-slate-400" />
            </div>

            {filteredBursts.length === 0 ? (
              <EmptyState text="No burst tests recorded yet. Run a Trigger Burst to populate results." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="pb-3 font-semibold">Test</th>
                      <th className="pb-3 font-semibold text-right">Requests</th>
                      <th className="pb-3 font-semibold text-right">Allowed</th>
                      <th className="pb-3 font-semibold text-right">Blocked</th>
                      <th className="pb-3 font-semibold text-right">Success Rate</th>
                      <th className="pb-3 font-semibold text-right">Requests/sec</th>
                      <th className="pb-3 font-semibold text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBursts.slice(0, 8).map((b) => {
                      const success = b.sent ? (b.allowed / b.sent) * 100 : 0;
                      const rps = b.durationMs > 0 ? b.sent / (b.durationMs / 1000) : 0;
                      return (
                        <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3">
                            <div className="font-medium text-slate-800">Burst — {b.key}</div>
                            <div className="text-[11px] text-slate-400">{new Date(b.ts).toLocaleString()}</div>
                          </td>
                          <td className="py-3 text-right font-mono text-slate-700">{b.sent}</td>
                          <td className="py-3 text-right font-mono text-emerald-600">{b.allowed}</td>
                          <td className="py-3 text-right font-mono text-rose-500">{b.blocked}</td>
                          <td className="py-3 text-right font-mono text-slate-700">{fmtNum(success, 1)}%</td>
                          <td className="py-3 text-right font-mono text-slate-700">{fmtNum(rps, 1)}</td>
                          <td className="py-3 text-right font-mono text-slate-500">{fmtDuration(b.durationMs)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const BurstStat: React.FC<{ label: string; value: string; tone?: 'good' | 'bad' }> = ({ label, value, tone }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
    <div className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">{label}</div>
    <div
      className={`text-xl font-bold ${
        tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-rose-500' : 'text-slate-900'
      }`}
    >
      {value}
    </div>
  </div>
);

const SkeletonGrid: React.FC = () => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-pulse">
    {Array.from({ length: 8 }).map((_, i) => (
      <div key={i} className="bg-slate-200/70 rounded-2xl h-24" />
    ))}
  </div>
);

const EmptyState: React.FC<{ text: string }> = ({ text }) => (
  <div className="py-12 flex flex-col items-center justify-center text-slate-400 text-sm">
    <BarChart3 className="w-8 h-8 mb-2 opacity-60" />
    <span>{text}</span>
  </div>
);

export default RateLimiterAnalytics;