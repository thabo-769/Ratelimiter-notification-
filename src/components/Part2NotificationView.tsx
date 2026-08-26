import React from 'react';
import ReactMarkdown from 'react-markdown';
import { BellRing, FileText } from 'lucide-react';
import designDoc from '../../docs/NOTIFICATION_SERVICE_DESIGN.md?raw';

export const Part2NotificationView: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <BellRing className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">Assessment Part 2</div>
            <h2 className="text-lg font-bold text-slate-900">Notification Service</h2>
            <p className="text-xs text-slate-500">System Design · ~10M notifications/day</p>
          </div>
          <span className="ml-auto hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <FileText className="w-4 h-4" /> Rendered from docs/NOTIFICATION_SERVICE_DESIGN.md
          </span>
        </div>
        <p className="text-xs text-slate-400">
          This part is presented as the original system-design document. It is intentionally left untouched.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-6 py-6 sm:px-8">
        <div className="md">
          <ReactMarkdown>{designDoc}</ReactMarkdown>
        </div>
      </div>
    </div>
  );
};

export default Part2NotificationView;