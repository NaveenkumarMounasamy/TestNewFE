import React, { useState, useEffect, useCallback } from 'react';
import { getAuditLogs } from '../services/adminApi';
import type { AuditLogItem } from '../types/api';

const TREND_COLOR_CLASS: Record<string, string> = {
  green: 'text-green-500',
  red: 'text-red-500',
  primary: 'text-primary',
  slate: 'text-slate-500',
};

function formatLogTime(iso: string): { date: string; time: string } {
  try {
    const d = new Date(iso);
    return {
      date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
  } catch {
    return { date: iso, time: '' };
  }
}

function AuditLogs(): React.ReactElement {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const pageSize = 20;

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getAuditLogs(pageNumber, pageSize);
      setLogs(result.items);
      setTotalCount(result.totalCount);
      setTotalPages(Math.max(1, result.totalPages));
    } catch {
      setLogs([]);
      setTotalCount(0);
      setTotalPages(1);
      setError('Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [pageNumber]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const summaryCards = [
    { label: 'Events (24h)', value: totalCount > 0 ? totalCount.toLocaleString() : '—', trend: '+14.5%', trendIcon: 'trending_up', color: 'green' },
    { label: 'Failed Logins', value: '24', trend: 'Unusual', trendIcon: 'warning', color: 'red' },
    { label: 'AI Queries', value: '3,102', trend: 'Avg 129/hr', trendIcon: 'psychology', color: 'primary' },
    { label: 'Storage Synced', value: '1.2 TB', trend: '4m ago', trendIcon: 'sync', color: 'slate' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full overflow-x-hidden">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Audit Logs</h1>
          <p className="text-xs sm:text-base text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">Immutable record of all system events and AI interactions.</p>
        </div>
        <div className="flex gap-2 sm:gap-3">
          <button type="button" className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold shadow-sm">
            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">filter_list</span>
            Views
          </button>
          <button type="button" className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-primary text-white px-3 py-2 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:bg-blue-700">
            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">download</span>
            CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8">
        {summaryCards.map((card) => (
          <div key={card.label} className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <p className="text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase tracking-wider">{card.label}</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">{card.value}</p>
            <p className={`${TREND_COLOR_CLASS[card.color] ?? 'text-slate-500'} text-[10px] sm:text-xs mt-1 font-bold flex items-center gap-1`}>
              <span className="material-symbols-outlined text-[14px]">{card.trendIcon}</span> {card.trend}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
        <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-slate-50/50 dark:bg-slate-800/50">
          <div className="flex-1 min-w-0">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
              <input className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-primary/10 outline-none transition-all" placeholder="Search logs..." type="text" />
            </div>
          </div>
          <button type="button" className="flex items-center justify-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="material-symbols-outlined text-[16px] sm:text-[18px]">calendar_today</span>
            Last 7 Days
          </button>
        </div>

        {loading && <div className="p-6 text-center text-slate-500 text-sm">Loading audit logs...</div>}
        {error && !loading && <div className="p-6 text-center text-red-600 dark:text-red-400 text-sm font-medium">{error}</div>}
        {!loading && !error && (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[800px] sm:min-w-0">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-900/50">
                  <th className="px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">User / ID</th>
                  <th className="px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Action</th>
                  <th className="hidden md:table-cell px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Resource</th>
                  <th className="px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Time</th>
                  <th className="hidden lg:table-cell px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {logs.map((log) => {
                  const { date, time } = formatLogTime(log.timestamp);
                  const displayUser = log.userEmail ?? '—';
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-[10px] shrink-0">
                            {displayUser.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[120px]">{displayUser}</p>
                            {log.ipAddress && <p className="text-[10px] text-slate-500 truncate hidden sm:block">{log.ipAddress}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {log.action}
                        </span>
                      </td>
                      <td className="hidden md:table-cell px-4 sm:px-6 py-4 text-xs text-slate-600 dark:text-slate-400 font-medium truncate max-w-[150px]">{log.entity}</td>
                      <td className="px-4 sm:px-6 py-4">
                        <p className="text-xs text-slate-900 dark:text-white font-bold tabular-nums">{date}</p>
                        <p className="text-[10px] text-slate-500 tabular-nums">{time}</p>
                      </td>
                      <td className="hidden lg:table-cell px-4 sm:px-6 py-4 text-right">
                        {log.details && <p className="text-xs text-slate-500 truncate max-w-[120px]">{log.details}</p>}
                        <button type="button" className="text-slate-400 hover:text-primary transition-colors" aria-label="View details">
                          <span className="material-symbols-outlined text-[20px]">info</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-4 sm:px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Showing <span className="font-bold text-slate-900 dark:text-white">{logs.length}</span> of <span className="font-bold text-slate-900 dark:text-white">{totalCount}</span>
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="size-8 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 text-[10px] font-bold"
              aria-label="Previous page"
            >
              ‹
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              const page = i + 1;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setPageNumber(page)}
                  className={`size-8 rounded-lg text-[10px] font-bold ${
                    pageNumber === page ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {page}
                </button>
              );
            })}
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              className="size-8 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 text-[10px] font-bold"
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuditLogs;
