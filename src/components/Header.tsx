import React from 'react';
import { GitBranch, ShieldCheck, BellRing, LayoutDashboard } from 'lucide-react';

export type AssessmentPart = 'part1' | 'part2';

interface HeaderProps {
  activePart: AssessmentPart;
  setActivePart: (part: AssessmentPart) => void;
}

const NAVItems = (
  activePart: AssessmentPart,
  setActivePart: (part: AssessmentPart) => void,
) => {
  const items: { id: AssessmentPart; label: string; sublabel: string; icon: React.ReactNode }[] = [
    { id: 'part1', label: 'Part 1 — Rate Limiter', sublabel: 'Implementation', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'part2', label: 'Part 2 — Notification Service', sublabel: 'System Design', icon: <BellRing className="w-4 h-4" /> },
  ];

  return (
    <>
      {items.map((item) => {
        const active = activePart === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActivePart(item.id)}
            className={`flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-sm font-medium transition-colors text-left ${
              active
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className={active ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
            <span className="hidden sm:block">
              <span className="block leading-tight">{item.label}</span>
              <span className={`block text-[10px] font-medium ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                {item.sublabel}
              </span>
            </span>
          </button>
        );
      })}
    </>
  );
};

export const Header: React.FC<HeaderProps> = ({ activePart, setActivePart }) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between gap-3 h-16 items-center">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900 truncate">Uncommon Assessment Suite</h1>
              <p className="text-xs text-slate-500">Instructor Practical Assessment</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2 ml-auto">
            <span className="hidden lg:flex items-center gap-1 text-[11px] font-medium text-slate-400 uppercase tracking-wider mr-1">
              <GitBranch className="w-3.5 h-3.5" /> Assessment
            </span>
            {NAVItems(activePart, setActivePart)}
          </nav>
        </div>
      </div>
    </header>
  );
};