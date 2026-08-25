import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Activity,
  CheckCircle2,
  XCircle,
  BarChart3,
  TimerReset,
  Gauge,
} from 'lucide-react';

interface LogEntry {
  id: string;
  key: string;
  timestamp: string;
  allowed: boolean;
  remaining: number;
}

interface Props {
  logs: LogEntry[];
  clientStatuses: Record<string, { allowedCount: number; blockedCount: number }>;
  windowSeconds: number;
}

const COLORS = {
  allowed: '#10b981',
  blocked: '#f43f5e',
  slate: '#94a3b8',
};

export const AnalyticsDashboard: React.FC<Props> = ({ logs, clientStatuses, windowSeconds }) => {
  const stats = useMemo(() => {
    const total = logs.length;
    const allowed = logs.filter((l) => l.allowed).length;
    const blocked = logs.filter((l) => !l.allowed).length;
    const rate = total ? Math.round((allowed / total) * 100) : 0;
    return { total, allowed, blocked, rate };
  }, [logs]);

  // Bucket logs into sequential "request groups" for the trend chart.
  const trend = useMemo(() => {
    const reversed = [...logs].reverse();
    return reversed.map((l, i) => ({
      group: `#${i + 1}`,
      Allowed: l.allowed ? 1 : 0,
      Throttled: l.allowed ? 0 : 1,
    }));
  }, [logs]);

  const byClient = useMemo(() => {
    return Object.entries(clientStatuses)
      .filter(([, v]) => v.allowedCount + v.blockedCount > 0)
      .map(([name, v]) => ({
        name: name.length > 14 ? name.slice(0, 14) + '…' : name,
        Allowed: v.allowedCount,
        Throttled: v.blockedCount,
      }));
  }, [clientStatuses]);

  const donut = useMemo(
    () => [
      { name: 'Allowed', value: stats.allowed, color: COLORS.allowed },
      { name: 'Throttled', value: stats.blocked, color: COLORS.blocked },
    ],
    [stats],
  );

  const card = 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5';
  const label = 'text-xs font-medium text-slate-500 uppercase tracking-wider';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className={`${card} flex items-center gap-3`}>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className={label}>Total Requests</div>
            <div className="text-2xl font-bold text-slate-900">{stats.total}</div>
          </div>
        </div>

        <div className={`${card} flex items-center gap-3`}>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className={label}>Allowed</div>
            <div className="text-2xl font-bold text-emerald-600">{stats.allowed}</div>
          </div>
        </div>

        <div className={`${card} flex items-center gap-3`}>
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <div className={label}>Throttled</div>
            <div className="text-2xl font-bold text-rose-500">{stats.blocked}</div>
          </div>
        </div>

        <div className={`${card} flex items-center gap-3`}>
          <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <div className={label}>Allow Rate</div>
            <div className="text-2xl font-bold text-slate-900">{stats.rate}%</div>
          </div>
        </div>
      </div>
<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Outcome trend */}
        <div className={`${card} lg:col-span-2`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Request Outcome Trend</h3>
              <p className="text-xs text-slate-500 mt-0.5">Each point is one request — green is allowed, red is throttled.</p>
            </div>
            <BarChart3 className="w-5 h-5 text-slate-400" />
          </div>

          {stats.total === 0 ? (
            <EmptyState text="Send requests to see the outcome trend chart." />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 5, right: 8, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gAllowed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.allowed} stopOpacity={0.5} />
                      <stop offset="100%" stopColor={COLORS.allowed} stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                  <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#94a3b8' }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="Allowed" stroke={COLORS.allowed} strokeWidth={2} fill="url(#gAllowed)" />
                  <Area type="monotone" dataKey="Throttled" stroke={COLORS.blocked} strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Donut summary */}
        <div className={card}>
          <h3 className="text-sm font-semibold text-slate-900 mb-1">Outcome Split</h3>
          <p className="text-xs text-slate-500 mb-2">Allowed vs throttled.</p>
          {stats.total === 0 ? (
            <EmptyState text="No data yet." compact />
          ) : (
            <div className="h-48 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donut} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={3} strokeWidth={0}>
                    {donut.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold text-slate-900">{stats.rate}%</span>
                <span className="text-xs text-slate-500">allowed</span>
              </div>
            </div>
          )}
          <div className="flex justify-center gap-5 mt-2 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.allowed }} /> Allowed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.blocked }} /> Throttled
            </span>
          </div>
        </div>
      </div>
{/* Per-client bar chart */}
      <div className={card}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Per-Client Comparison</h3>
            <p className="text-xs text-slate-500 mt-0.5">Isolation: how much each key was allowed vs throttled.</p>
          </div>
          <TimerReset className="w-5 h-5 text-slate-400" />
        </div>
        {byClient.length === 0 ? (
          <EmptyState text="Send requests to compare clients." />
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byClient} margin={{ top: 5, right: 8, left: -22, bottom: 0 }} barSize={26}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} />
                <Tooltip cursor={{ fill: '#f8fafc' }} />
                <Bar dataKey="Allowed" stackId="a" fill={COLORS.allowed} />
                <Bar dataKey="Throttled" stackId="a" fill={COLORS.blocked} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="text-[11px] text-slate-400 mt-2">
          Window: {windowSeconds}s · Analytics reflect only the currently visible live log.
        </p>
      </div>
    </div>
  );
};

const EmptyState: React.FC<{ text: string; compact?: boolean }> = ({ text, compact }) => (
  <div className={`${compact ? 'py-6' : 'py-14'} flex flex-col items-center justify-center text-slate-400`}>
    <BarChart3 className="w-8 h-8 mb-2 opacity-60" />
    <span className="text-sm">{text}</span>
  </div>
);

export default AnalyticsDashboard;