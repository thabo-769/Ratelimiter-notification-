import React from 'react';
import {
  ShieldCheck,
  BellRing,
  Gauge,
  TerminalSquare,
  LineChart,
  ListChecks,
  ArrowRight,
  TimerReset,
  KeyRound,
} from 'lucide-react';
import type { Part1Tab } from './Part1RateLimiter';

interface OverviewProps {
  activeTab: Part1Tab;
  onNavigate: (tab: Part1Tab) => void;
}

const sectionLinks: { tab: Part1Tab; title: string; desc: string; icon: React.ReactNode }[] = [
  {
    tab: 'console',
    title: 'Test Console',
    desc: 'Configure the rate limit and send real requests (single or burst) to any client key.',
    icon: <TerminalSquare className="w-5 h-5" />,
  },
  {
    tab: 'analytics',
    title: 'Analytics',
    desc: 'Live, real-time charts and metric cards generated from the rate limiter’s actual activity.',
    icon: <LineChart className="w-5 h-5" />,
  },
  {
    tab: 'results',
    title: 'Results',
    desc: 'Automated unit & integration test suite that validates the rate limiter behaviour.',
    icon: <ListChecks className="w-5 h-5" />,
  },
];

export const Overview: React.FC<OverviewProps> = ({ activeTab, onNavigate }) => {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Assessment Structure</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            className={`rounded-xl border p-4 space-y-2 ${
              activeTab === 'analytics' ? 'border-blue-300 bg-blue-50/60' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </span>
              Part 1 — Rate Limiter
            </div>
            <p className="text-xs text-slate-500">
              Working in-memory rate limiter (Sliding Window core, Token Bucket bonus) with live analytics.
            </p>
            <div className="pt-1 space-y-1 text-xs text-slate-600">
              <button
                onClick={() => onNavigate('overview')}
                className={`flex items-center gap-1.5 font-medium ${activeTab === 'overview' ? 'text-blue-700' : 'hover:text-blue-700'}`}
              >
                <ArrowRight className="w-3 h-3" /> Overview
              </button>
              <button onClick={() => onNavigate('console')} className="flex items-center gap-1.5 font-medium hover:text-blue-700">
                <ArrowRight className="w-3 h-3" /> Test Console
              </button>
              <button onClick={() => onNavigate('analytics')} className="flex items-center gap-1.5 font-medium hover:text-blue-700">
                <ArrowRight className="w-3 h-3" /> Analytics
              </button>
              <button onClick={() => onNavigate('results')} className="flex items-center gap-1.5 font-medium hover:text-blue-700">
                <ArrowRight className="w-3 h-3" /> Results
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <BellRing className="w-4 h-4" />
              </span>
              Part 2 — Notification Service
            </div>
            <p className="text-xs text-slate-500">
              System design for a scalable multi-channel notification service (~10M messages/day).
            </p>
            <p className="text-xs text-slate-400">Open the “Part 2” tab in the header to view the design document.</p>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Part 1 — Overview</div>
        <h2 className="text-xl font-bold text-slate-900">Rate Limiter</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          A production-style, in-memory rate limiter. It enforces a per-key quota using a{' '}
          <strong>sliding window</strong> algorithm (core) with a <strong>token bucket</strong> policy available
          as a bonus option. Every request runs through the real limiter, and everything you see in the
          Analytics dashboard is derived from the actual <code className="text-xs">allow()</code> calls made in
          the Test Console.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl border border-slate-200 p-3 flex items-start gap-2.5">
            <Gauge className="w-4 h-4 text-blue-600 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-800">Sliding Window Policy</div>
              <p className="text-xs text-slate-500">Allows up to N requests per W-second window, sliding as time advances.</p>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 flex items-start gap-2.5">
            <TimerReset className="w-4 h-4 text-blue-600 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-800">Injectable Time</div>
              <p className="text-xs text-slate-500">Deterministic time provider for tests plus a “time leap” tool in the console.</p>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 flex items-start gap-2.5">
            <KeyRound className="w-4 h-4 text-blue-600 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-800">Per-Key Isolation</div>
              <p className="text-xs text-slate-500">Independent quotas per client key — hammering one key never throttles another.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sectionLinks.map((link) => (
          <button
            key={link.tab}
            onClick={() => onNavigate(link.tab)}
            className="group bg-white p-5 rounded-2xl border border-slate-200 shadow-sm text-left hover:border-blue-300 hover:shadow-md transition"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              {link.icon}
            </div>
            <div className="font-semibold text-slate-900 flex items-center gap-1">
              {link.title}
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{link.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Overview;
