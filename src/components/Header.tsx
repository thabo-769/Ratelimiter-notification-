import React from 'react';

interface HeaderProps {
  activeTab: 'playground' | 'tests';
  setActiveTab: (tab: 'playground' | 'tests') => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Uncommon Assessment Suite</h1>
            <p className="text-xs text-slate-500">Instructor Assessment</p>
          </div>
          
          <nav className="flex space-x-1 sm:space-x-2">
            <button
              onClick={() => setActiveTab('playground')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'playground'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Rate Limiter Playground
            </button>
            <button
              onClick={() => setActiveTab('tests')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'tests'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Automated Tests
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};