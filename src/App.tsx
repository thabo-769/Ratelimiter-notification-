import { useState } from 'react';
import { Header, AssessmentPart } from './components/Header';
import { Part1RateLimiter } from './components/Part1RateLimiter';
import { Part2NotificationView } from './components/Part2NotificationView';

export default function App() {
  const [activePart, setActivePart] = useState<AssessmentPart>('part1');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Header activePart={activePart} setActivePart={setActivePart} />

      <main className="flex-1">
        {activePart === 'part1' && <Part1RateLimiter />}
        {activePart === 'part2' && <Part2NotificationView />}
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        Uncommon.org Instructor Practical Assessment &bull; Part 1 — Rate Limiter · Part 2 — Notification Service
      </footer>
    </div>
  );
}