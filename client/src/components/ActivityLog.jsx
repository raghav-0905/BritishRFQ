import React from 'react';

const eventIcons = {
  bid_submitted: (
    <div className="w-8 h-8 rounded-full bg-accent-cyan/20 flex items-center justify-center">
      <svg className="w-4 h-4 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
  ),
  time_extended: (
    <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
      <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
  ),
  closed: (
    <div className="w-8 h-8 rounded-full bg-slate-500/20 flex items-center justify-center">
      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
  ),
  force_closed: (
    <div className="w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center">
      <svg className="w-4 h-4 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
  ),
};

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  });
}

export default function ActivityLog({ logs }) {
  if (!logs || logs.length === 0) {
    return (
      <div className="text-center py-8 text-slate-500">
        <svg className="w-12 h-12 mx-auto mb-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-sm">No activity yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {logs.map((log, index) => (
        <div
          key={log.id}
          className="flex items-start gap-3 p-3 rounded-xl hover:bg-white/[0.02] transition-colors duration-200 animate-fade-in"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          {eventIcons[log.event_type] || eventIcons.bid_submitted}

          <div className="flex-1 min-w-0">
            <p className="text-sm text-slate-300">{log.description}</p>
            {log.event_type === 'time_extended' && log.old_close_time && (
              <div className="mt-1 text-xs text-slate-500 flex items-center gap-2">
                <span className="text-rose-400/70 line-through">{formatTime(log.old_close_time)}</span>
                <svg className="w-3 h-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
                <span className="text-emerald-400/70">{formatTime(log.new_close_time)}</span>
              </div>
            )}
          </div>

          <span className="text-xs text-slate-600 whitespace-nowrap mt-0.5">
            {formatTime(log.created_at)}
          </span>
        </div>
      ))}
    </div>
  );
}
