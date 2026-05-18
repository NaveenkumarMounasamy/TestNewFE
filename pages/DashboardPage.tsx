import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import {
  getDashboardOverview,
  getRecentChats,
  getSentiment,
  loadDashboardSummaryOnly,
} from '../services/dashboardApi';
import { ApiError } from '../services/apiClient';
import type { DashboardSummary as Summary, RecentChatItem, SentimentResponse } from '../types/api';

const usageData = [
  { name: 'Mon', users: 400, docs: 2400 },
  { name: 'Tue', users: 300, docs: 1398 },
  { name: 'Wed', users: 200, docs: 9800 },
  { name: 'Thu', users: 278, docs: 3908 },
  { name: 'Fri', users: 189, docs: 4800 },
  { name: 'Sat', users: 239, docs: 3800 },
  { name: 'Sun', users: 349, docs: 4300 },
];

function formatRelative(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  } catch {
    return iso;
  }
}

function sentimentToChartData(s: SentimentResponse): { name: string; value: number; color: string }[] {
  const total = s.positiveFeedback + s.negativeFeedback || 1;
  return [
    { name: 'Positive', value: Math.round((s.positiveFeedback / total) * 100), color: '#10b981' },
    { name: 'Negative', value: Math.round((s.negativeFeedback / total) * 100), color: '#ef4444' },
  ];
}

function DashboardPage(): React.ReactElement {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [recentChats, setRecentChats] = useState<RecentChatItem[]>([]);
  const [sentiment, setSentiment] = useState<SentimentResponse | null>(null);
  const [kpisLoading, setKpisLoading] = useState(true);
  const [extrasLoading, setExtrasLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadExtras = () => {
      Promise.allSettled([getRecentChats(10), getSentiment(30)])
        .then(([chatsR, sentR]) => {
          if (cancelled) return;
          if (chatsR.status === 'fulfilled') setRecentChats(chatsR.value);
          if (sentR.status === 'fulfilled') setSentiment(sentR.value);
        })
        .finally(() => { if (!cancelled) setExtrasLoading(false); });
    };

    const loadKpisThenExtras = () => {
      loadDashboardSummaryOnly()
        .then((s) => { if (!cancelled) setSummary(s); })
        .catch(() => { if (!cancelled) setSummary(null); })
        .finally(() => { if (!cancelled) setKpisLoading(false); });
      loadExtras();
    };

    getDashboardOverview(10, 30)
      .then((data) => {
        if (cancelled) return;
        setSummary(data.summary);
        setRecentChats(data.recentChats);
        setSentiment(data.sentiment);
        setKpisLoading(false);
        setExtrasLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) loadKpisThenExtras();
        else {
          setSummary(null);
          setKpisLoading(false);
          loadExtras();
        }
      });

    return () => { cancelled = true; };
  }, []);

  const sentimentChart = sentiment ? sentimentToChartData(sentiment) : [];
  const totalFeedback = sentiment ? sentiment.positiveFeedback + sentiment.negativeFeedback : 0;
  const positivePct = totalFeedback > 0 && sentiment
    ? Math.round((sentiment.positiveFeedback / totalFeedback) * 100)
    : 88;

  const kpis = summary
    ? [
        { label: 'Total Chats', value: summary.totalChats.toLocaleString(), trend: '', sub: 'Sessions', icon: 'forum' as const },
        { label: 'Today Queries', value: summary.todayQueries.toLocaleString(), trend: '', sub: 'AI queries today', icon: 'chat' as const },
        { label: 'Files Processed', value: summary.filesProcessed.toLocaleString(), trend: '', sub: 'Indexed', icon: 'article' as const },
        { label: 'Feedback Score', value: summary.feedbackScore.toFixed(1), trend: '', sub: `${summary.activeSessions} active sessions`, icon: 'sentiment_very_satisfied' as const },
      ]
    : [
        { label: 'Total Chats', value: '—', trend: '', sub: 'Connect API', icon: 'forum' as const },
        { label: 'Today Queries', value: '—', trend: '', sub: 'Connect API', icon: 'chat' as const },
        { label: 'Files Processed', value: '—', trend: '', sub: 'Connect API', icon: 'article' as const },
        { label: 'Feedback Score', value: '—', trend: '', sub: 'Connect API', icon: 'sentiment_very_satisfied' as const },
      ];

  return (
    <div className="max-w-[1280px] mx-auto p-4 sm:p-6 lg:p-10 w-full overflow-x-hidden">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Executive Overview</h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">System performance and AI metrics.</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <div className="flex items-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 shadow-sm">
            <span className="material-symbols-outlined text-slate-400 mr-2 text-xl">calendar_today</span>
            <span className="text-xs sm:text-sm font-medium">Last 30 Days</span>
          </div>
          <button type="button" className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-blue-700 transition-colors shadow-sm">
            <span className="material-symbols-outlined text-lg">download</span> Export
          </button>
        </div>
      </div>

      {kpisLoading && <p className="text-sm text-slate-500 mb-4">Loading metrics…</p>}
      {!kpisLoading && extrasLoading && (
        <p className="text-sm text-slate-400 mb-4">Updating sentiment and recent chats…</p>
      )}

      <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{kpi.label}</p>
              <span className="material-symbols-outlined text-primary bg-primary/10 rounded-lg p-1.5 text-lg sm:text-xl">{kpi.icon}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-xl sm:text-2xl font-bold tracking-tight">{kpi.value}</p>
              {kpi.trend && (
                <span className="text-[10px] sm:text-xs font-bold text-emerald-600 flex items-center">
                  <span className="material-symbols-outlined text-sm">arrow_upward</span> {kpi.trend}
                </span>
              )}
            </div>
            <p className="mt-1 text-[10px] text-slate-400">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-2">
            <div>
              <h3 className="font-bold text-base sm:text-lg">Usage Trends</h3>
              <p className="text-[10px] sm:text-xs text-slate-500">Daily users vs volume</p>
            </div>
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-medium">
                <span className="size-2 rounded-full bg-primary" /> Users
              </div>
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-medium">
                <span className="size-2 rounded-full bg-slate-300" /> Docs
              </div>
            </div>
          </div>
          <div className="h-[250px] sm:h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={usageData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={10} />
                <YAxis fontSize={10} />
                <Tooltip />
                <Bar dataKey="users" fill="#2C097F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="docs" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm flex flex-col">
          <div className="mb-6 w-full">
            <h3 className="font-bold text-base sm:text-lg">Sentiment</h3>
            <p className="text-[10px] sm:text-xs text-slate-500">AI Accuracy Rating {sentiment && `• Score ${sentiment.sentimentScore.toFixed(2)}`}</p>
          </div>
          <div className="relative size-36 sm:size-44 mb-6 mx-auto">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sentimentChart.length ? sentimentChart : [{ name: 'No data', value: 100, color: '#e2e8f0' }]} cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={2} dataKey="value">
                  {(sentimentChart.length ? sentimentChart : [{ name: 'No data', value: 100, color: '#e2e8f0' }]).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl sm:text-2xl font-bold">{positivePct}%</span>
              <span className="text-[8px] sm:text-[10px] uppercase font-black text-slate-400 tracking-wider">Positive</span>
            </div>
          </div>
          <div className="w-full space-y-2 sm:space-y-3">
            {sentimentChart.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs sm:text-sm">
                  <span className="size-1.5 sm:size-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-600 dark:text-slate-400 font-medium">{item.name}</span>
                </div>
                <span className="font-bold text-xs sm:text-sm">{item.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {recentChats.length > 0 && (
        <div className="mt-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm">
          <h3 className="font-bold text-base sm:text-lg mb-4">Recent Chats</h3>
          <ul className="space-y-2">
            {recentChats.map((c) => (
              <li key={c.sessionId}>
                <button type="button" onClick={() => navigate('/chat')} className="w-full text-left flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{c.sessionName}</p>
                    <p className="text-xs text-slate-500 truncate max-w-[200px]">{c.lastMessage || 'No preview'}</p>
                  </div>
                  <span className="text-[10px] text-slate-400">{c.messageCount} msgs • {formatRelative(c.lastActivity)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
