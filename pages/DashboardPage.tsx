import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { getDashboardSummary, getRecentChats, getSentiment } from '../services/dashboardApi';
import type { DashboardSummary as Summary, RecentChatItem, SentimentResponse } from '../types/api';

interface SentimentItem {
  name: string;
  value: number;
  color: string;
}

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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, chats, sent] = await Promise.all([getDashboardSummary(), getRecentChats(10), getSentiment(30)]);
        if (!cancelled) {
          setSummary(s);
          setRecentChats(chats);
          setSentiment(sent);
        }
      } catch {
        if (!cancelled) setSummary(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // const sentimentChart = sentiment ? sentimentToChartData(sentiment) : [];
  const totalFeedback = sentiment ? sentiment.positiveFeedback + sentiment.negativeFeedback : 0;
  // const positivePct = totalFeedback > 0 && sentiment
  //   ? Math.round((sentiment.positiveFeedback / totalFeedback) * 100)
  //   : 88;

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

  const usageData = [
    { name: "Mon", users: 40, docs: 24 },
    { name: "Tue", users: 30, docs: 13 },
    { name: "Wed", users: 20, docs: 18 },
    { name: "Thu", users: 27, docs: 39 },
    { name: "Fri", users: 18, docs: 48 },
    { name: "Sat", users: 23, docs: 38 },
    { name: "Sun", users: 34, docs: 43 },
  ];

  const accuracyData: SentimentItem[] = [
    { name: "Most Accurate", value: 40, color: "#22c55e" }, // green
    { name: "Moderately", value: 25, color: "#14b8a6" }, // teal
    { name: "Less Accurate", value: 15, color: "#f59e0b" }, // amber
    { name: "No Response", value: 10, color: "#f97316" }, // orange
    { name: "Ambiguity", value: 10, color: "#ef4444" }, // red
  ];

  const avgScore = 84;

  const knowledgeGaps = [
    { rank: "01", label: "Remote Work Stipend", queries: 84, action: "Train AI", actionVariant: "primary" },
    { rank: "02", label: "Q4 Travel Policy", queries: 62, action: "Add Source", actionVariant: "outline" },
    { rank: "03", label: "Dental Insurance Plans", queries: 55, action: "Train AI", actionVariant: "primary" },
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

      {loading && <p className="text-sm text-slate-500 mb-4">Loading dashboard...</p>}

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

        {/* ── Accuracy Distribution (was Sentiment) ── */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm flex flex-col">
          <div className="mb-6 w-full">
            <h3 className="font-bold text-base sm:text-lg">Accuracy Distribution</h3>
          </div>
          <div className="relative size-36 sm:size-44 mb-6 mx-auto">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={accuracyData.length ? accuracyData : [{ name: 'No data', value: 100, color: '#e2e8f0' }]}
                  cx="50%" cy="50%"
                  innerRadius={62} outerRadius={75}
                  paddingAngle={0}
                  dataKey="value"
                  startAngle={90} endAngle={-270}
                >
                  {(accuracyData.length ? accuracyData : [{ name: 'No data', value: 100, color: '#e2e8f0' }]).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl sm:text-2xl font-bold">{avgScore}%</span>
              <span className="text-[8px] sm:text-[10px] uppercase font-black text-slate-400 tracking-wider">AVG SCORE</span>
            </div>
          </div>
          <div className="w-full space-y-2 sm:space-y-3">
            {accuracyData.map((item) => (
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

        {/* ── Knowledge Gaps ── */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-base sm:text-lg">
              Knowledge Gaps{" "}
              <span className="text-slate-400 font-normal text-xs sm:text-sm">(Top 10 No KB Response Tags)</span>
            </h3>
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 border border-red-200 bg-red-50 rounded px-2 py-1 whitespace-nowrap">
              Priority Action Needed
            </span>
          </div>

          {/* Body: list + AI suggestion */}
          <div className="flex flex-col lg:flex-row flex-1">
            {/* Gap list */}
            <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {knowledgeGaps.map((gap) => (
                <div key={gap.rank} className="flex items-center justify-between px-4 sm:px-6 py-4 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs text-slate-400 font-semibold w-6 shrink-0">{gap.rank}</span>
                    <span className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{gap.label}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-slate-400 whitespace-nowrap">{gap.queries} queries</span>
                    {gap.actionVariant === "primary" ? (
                      <button className="text-xs font-semibold px-3 py-1 rounded-md bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap">
                        {gap.action}
                      </button>
                    ) : (
                      <button className="text-xs font-semibold px-3 py-1 rounded-md border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">
                        {gap.action}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* AI Suggested Action panel */}
            <div className="lg:w-[300px] shrink-0 bg-slate-50 dark:bg-slate-800/50 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <svg className="size-4 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z" />
                    <path d="M5 3l.75 2.25L8 6l-2.25.75L5 9l-.75-2.25L2 6l2.25-.75z" />
                    <path d="M19 15l.75 2.25L22 18l-2.25.75L19 21l-.75-2.25L16 18l2.25-.75z" />
                  </svg>
                  <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    AI Suggested Action
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Detected high failure rate for{" "}
                  <strong className="text-slate-900 dark:text-white">"Remote Work Stipend"</strong>.
                  Multiple sources mention varied amounts. Suggesting normalization of 2024 policy document.
                </p>
              </div>
              <div className="flex gap-2">
                <button className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors">
                  Bulk Resolve Gaps
                </button>
                <button className="px-3 sm:px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                  Dismiss
                </button>
              </div>
            </div>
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
