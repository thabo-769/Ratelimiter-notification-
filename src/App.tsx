import { useState } from 'react';
import { Header } from './components/Header';
import { RateLimiterPlayground } from './components/RateLimiterPlayground';
import { TestResultsView } from './components/TestResultsView';

export default function App() {
  const [activeTab, setActiveTab] = useState<'playground' | 'tests'>('playground');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1">
        {activeTab === 'playground' && <RateLimiterPlayground />}
        {activeTab === 'tests' && <TestResultsView />}
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        Uncommon.org Instructor Practical Assessment &bull; Completed August 2026
      </footer>
    </div>
  );
}