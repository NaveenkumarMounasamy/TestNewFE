import React, { useState, useEffect, useCallback } from 'react';
import { getAuditLogs, exportAuditLogsCsv } from '../services/adminApi';
import type { AuditLogItem } from '../types/api';

const TREND_COLOR_CLASS: Record<string, string> = {
  green: 'text-emerald-500',
  red: 'text-rose-500',
  primary: 'text-indigo-600',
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

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

function AuditLogs(): React.ReactElement {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 400);
  const [daysFilter, setDaysFilter] = useState<number | undefined>(7);
  const [actionFilter, setActionFilter] = useState<string>('');
  const [entityFilter, setEntityFilter] = useState<string>('');

  // Selected Log for Popup
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const pageSize = 20;

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getAuditLogs(
        pageNumber, 
        pageSize, 
        debouncedSearch || undefined, 
        daysFilter || undefined,
        actionFilter || undefined,
        entityFilter || undefined
      );
      setLogs(result.items || []);
      setTotalCount(result.totalCount || 0);
      setTotalPages(Math.max(1, result.totalPages));
    } catch {
      setLogs([]);
      setTotalCount(0);
      setTotalPages(1);
      setError('Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [pageNumber, debouncedSearch, daysFilter, actionFilter, entityFilter]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await exportAuditLogsCsv(
        debouncedSearch || undefined, 
        daysFilter || undefined,
        actionFilter || undefined,
        entityFilter || undefined
      );
    } catch (err) {
      console.error('Export failed', err);
      alert('Failed to export CSV. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, daysFilter, actionFilter, entityFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const summaryCards = [
    { label: 'Events (24h)', value: totalCount > 0 ? totalCount.toLocaleString() : '—', trend: '+14.5%', trendIcon: 'trending_up', color: 'green' },
    { label: 'Failed Logins', value: '24', trend: 'Unusual', trendIcon: 'warning', color: 'red' },
    { label: 'AI Queries', value: '3,102', trend: 'Avg 129/hr', trendIcon: 'psychology', color: 'primary' },
    { label: 'Storage Synced', value: '1.2 TB', trend: '4m ago', trendIcon: 'sync', color: 'slate' },
  ];

  const safeLogs = Array.isArray(logs) ? logs : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full overflow-x-hidden animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Audit Logs</h1>
          <p className="text-xs sm:text-base text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">Immutable record of all system events and AI interactions.</p>
        </div>
        <div className="flex gap-2 sm:gap-3">
          <button type="button" onClick={() => { setSearchQuery(''); setDaysFilter(7); setActionFilter(''); setEntityFilter(''); }} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold shadow-sm hover:bg-slate-50 transition-colors text-slate-700 dark:text-slate-300">
            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">refresh</span>
            Reset Filters
          </button>
          <button 
            type="button" 
            onClick={handleExport}
            disabled={isExporting || totalCount === 0}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-indigo-600 text-white px-3 py-2 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-bold shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? (
              <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <span className="material-symbols-outlined text-[18px] sm:text-[20px]">download</span>
            )}
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8">
        {summaryCards.map((card) => (
          <div key={card.label} className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow">
            <p className="text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase tracking-wider">{card.label}</p>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1.5">{card.value}</p>
            <p className={`${TREND_COLOR_CLASS[card.color] ?? 'text-slate-500'} text-[11px] sm:text-xs mt-2 font-bold flex items-center gap-1.5`}>
              <span className="material-symbols-outlined text-[16px]">{card.trendIcon}</span> {card.trend}
            </p>
          </div>
        ))}
      </div>

      {/* Main Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm flex flex-col">
        
        {/* Advanced Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-slate-50/50 dark:bg-slate-800/20">
          <div className="flex-1 min-w-0">
            <div className="relative group">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px] group-focus-within:text-indigo-500 transition-colors">search</span>
              <input 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all placeholder:text-slate-400 shadow-sm" 
                placeholder="Search by user, action, resource, or details..." 
                type="text" 
              />
            </div>
          </div>
          <div className="flex items-center gap-3 overflow-x-auto custom-scrollbar pb-2 sm:pb-0">
            <div className="relative shrink-0">
              <select 
                value={daysFilter || ''}
                onChange={(e) => setDaysFilter(e.target.value ? Number(e.target.value) : undefined)}
                className="appearance-none pl-10 pr-8 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all shadow-sm cursor-pointer"
              >
                <option value="">All Time</option>
                <option value="1">Last 24 Hours</option>
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
              </select>
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">calendar_today</span>
              <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[20px]">expand_more</span>
            </div>
            
            <div className="relative shrink-0">
              <select 
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="appearance-none pl-10 pr-8 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all shadow-sm cursor-pointer"
              >
                <option value="">All Actions</option>
                <option value="POST /API/CHAT/MESSAGE">Chat Message</option>
                <option value="POST /API/CHAT/FEEDBACK">Chat Feedback</option>
                <option value="POST /API/FILES/UPLOAD">File Upload</option>
                <option value="POST /API/AUTH/LOGIN">Login</option>
              </select>
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">bolt</span>
              <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[20px]">expand_more</span>
            </div>
            
            <div className="relative shrink-0">
              <select 
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="appearance-none pl-10 pr-8 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all shadow-sm cursor-pointer"
              >
                <option value="">All Resources</option>
                <option value="Chat">Chat</option>
                <option value="File">File</option>
                <option value="Auth">Auth</option>
              </select>
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">folder_open</span>
              <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[20px]">expand_more</span>
            </div>
          </div>
        </div>

        {loading && (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-4">
            <div className="size-8 border-[3px] border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
            <p className="text-sm font-semibold tracking-wide">Loading audit records...</p>
          </div>
        )}
        
        {error && !loading && (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
            <span className="material-symbols-outlined text-4xl text-red-500">error</span>
            <div className="text-red-600 dark:text-red-400 text-sm font-medium">{error}</div>
            <button onClick={loadLogs} className="mt-2 text-indigo-600 text-sm font-bold hover:underline">Try Again</button>
          </div>
        )}
        
        {!loading && !error && safeLogs.length === 0 && (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-5xl text-slate-300">search_off</span>
            <p className="text-base font-semibold text-slate-700 dark:text-slate-300">No logs found</p>
            <p className="text-sm">Try adjusting your search or filter criteria.</p>
          </div>
        )}

        {!loading && !error && safeLogs.length > 0 && (
          <div className="overflow-x-auto custom-scrollbar w-full flex-1">
            <table className="w-full text-left border-collapse min-w-[900px] sm:min-w-0">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-700">
                  <th className="px-5 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest whitespace-nowrap">User / Context</th>
                  <th className="px-5 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest whitespace-nowrap">Action</th>
                  <th className="px-5 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest whitespace-nowrap">Resource</th>
                  <th className="px-5 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest whitespace-nowrap">Timestamp</th>
                  <th className="px-5 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right whitespace-nowrap">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {safeLogs.map((log) => {
                  const { date, time } = formatLogTime(log.timestamp);
                  const displayUser = log.userEmail ?? 'System';
                  return (
                    <tr 
                      key={log.id} 
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-indigo-50/50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="size-9 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-700 dark:text-indigo-400 font-bold text-[11px] shrink-0 border border-indigo-200 dark:border-indigo-800">
                            {displayUser.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate max-w-[160px]">{displayUser}</p>
                            {log.ipAddress && <p className="text-[10px] font-medium text-slate-500 truncate mt-0.5">{log.ipAddress}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-sm">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-[16px] text-slate-400">
                            {log.entity.toLowerCase() === 'chat' ? 'chat_bubble' : log.entity.toLowerCase() === 'file' ? 'description' : 'layers'}
                          </span>
                          <span className="text-[13px] text-slate-700 dark:text-slate-300 font-semibold">{log.entity}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-[13px] text-slate-900 dark:text-white font-bold tabular-nums tracking-tight">{date}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums font-medium mt-0.5">{time}</p>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          {log.details && <p className="text-[12px] text-slate-500 truncate max-w-[160px] italic">{log.details}</p>}
                          <div className="size-8 rounded-full flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 group-hover:text-indigo-600 group-hover:border-indigo-200 group-hover:bg-indigo-50 transition-all shadow-sm">
                            <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        
        {/* Pagination Footer */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 mt-auto">
          <p className="text-xs font-medium text-slate-500">
            Showing <span className="font-bold text-slate-900 dark:text-white">{safeLogs.length}</span> of <span className="font-bold text-slate-900 dark:text-white">{totalCount}</span> logs
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="flex items-center justify-center h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-bold transition-colors bg-transparent shadow-sm"
            >
              Previous
            </button>
            <div className="hidden sm:flex items-center gap-1">
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                // simple pagination logic for display
                let startPage = Math.max(1, pageNumber - 2);
                if (startPage + 4 > totalPages) {
                  startPage = Math.max(1, totalPages - 4);
                }
                const page = startPage + i;
                if (page > totalPages) return null;

                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setPageNumber(page)}
                    className={`size-8 rounded-lg text-xs font-bold transition-colors ${
                      pageNumber === page 
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 border border-indigo-600' 
                        : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              className="flex items-center justify-center h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-bold transition-colors bg-transparent shadow-sm"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ── Enterprise Audit Log Details Modal ── */}
      {selectedLog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200 dark:border-slate-700 animate-in slide-in-from-bottom-4 duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center gap-4">
                <div className="size-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-200 dark:border-indigo-800/50 shadow-sm">
                  <span className="material-symbols-outlined text-[20px]">policy</span>
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg tracking-tight">Audit Event Record</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">{selectedLog.id.split('-')[0]}</span>
                    <span className="size-1 rounded-full bg-slate-300"></span>
                    <span className="text-xs font-medium text-slate-500">{formatLogTime(selectedLog.timestamp).date} {formatLogTime(selectedLog.timestamp).time}</span>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setSelectedLog(null)}
                className="size-9 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto custom-scrollbar space-y-6">
              
              {/* Context Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5"><span className="material-symbols-outlined text-[14px]">person</span> User Identity</span>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate" title={selectedLog.userEmail || 'System'}>{selectedLog.userEmail || 'System'}</span>
                </div>
                <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5"><span className="material-symbols-outlined text-[14px]">bolt</span> Action Performed</span>
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate px-2 py-1 bg-slate-200/50 dark:bg-slate-700/50 rounded inline-block w-full text-center" title={selectedLog.action}>{selectedLog.action}</span>
                </div>
                <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5"><span className="material-symbols-outlined text-[14px]">folder</span> Target Resource</span>
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400 truncate" title={selectedLog.entity}>{selectedLog.entity}</span>
                </div>
                <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5"><span className="material-symbols-outlined text-[14px]">router</span> IP Address</span>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono truncate" title={selectedLog.ipAddress || 'Internal Network'}>{selectedLog.ipAddress || 'Internal Network'}</span>
                </div>
              </div>

              {/* Detail Payload */}
              <div className="bg-[#F8F9FC] dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm text-slate-500">code_blocks</span>
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300">Payload & Details</h4>
                </div>
                <div className="p-5">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-4 font-mono text-sm text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[250px]">
                    {selectedLog.details || 'No additional payload or details recorded for this event.'}
                  </div>
                </div>
              </div>

              {/* System Metadata */}
              <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 mt-6">
                <p className="text-xs text-slate-400 font-medium">Record ID: <span className="font-mono text-slate-500">{selectedLog.id}</span></p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AuditLogs;
