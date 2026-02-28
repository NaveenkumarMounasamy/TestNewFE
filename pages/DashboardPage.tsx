import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { getDashboardSummary, getRecentChats, getSentiment } from '../services/dashboardApi';
import type { DashboardSummary as Summary, RecentChatItem, SentimentResponse } from '../types/api';
import { COLORS, Icons } from '../constants';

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

const tagData = [
  {
    name: "Payroll Policy",
    total: 2450,
    accuracy: 92,
    distribution: 85,
    source: "Finance_Manual_v2.pdf",
    status: "Healthy",
    breakdown: {
      positive: 2100,
      negative: 200,
      noResponse: 150,
    },
  },
  {
    name: "Benefits FAQ",
    total: 1820,
    accuracy: 68,
    distribution: 60,
    source: "Employee_Handbook.pdf",
    status: "Needs Attention",
    breakdown: {
      positive: 1100,
      negative: 400,
      noResponse: 320,
    },
  },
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
  const [expandedTag, setExpandedTag] = useState<string | null>(null);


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


  const totalFeedback = sentiment ? sentiment.positiveFeedback + sentiment.negativeFeedback : 0;




  const kpis = [
    { label: 'Overall Accuracy', value: '84%', trend: '+2.4%', trendType: 'up' },
    { label: 'Total Questions', value: '12,450', sub: 'vs 11.2k last mo.' },
    { label: 'Positive Feedback', value: '72%', trend: '+5.0%', trendType: 'up' },
    { label: 'Negative Feedback', value: '18%', trend: '-0.5%', trendType: 'down' },
    { label: 'No KB Response', value: '420', trend: '-12%', trendType: 'down' },
    { label: 'Ambiguity Cases', value: '156', trend: '+2%', trendType: 'up' },
  ];

  const accuracyData: SentimentItem[] = [
    { name: "Most Accurate", value: 40, color: "#22c55e" },
    { name: "Moderately", value: 25, color: "#14b8a6" },
    { name: "Less Accurate", value: 15, color: "#f59e0b" },
    { name: "No Response", value: 10, color: "#f97316" },
    { name: "Ambiguity", value: 10, color: "#ef4444" },
  ];

  const avgScore = 84;

  const knowledgeGaps = [
    { rank: "01", label: "Remote Work Stipend", queries: 84, action: "Train AI", actionVariant: "primary" },
    { rank: "02", label: "Q4 Travel Policy", queries: 62, action: "Add Source", actionVariant: "outline" },
    { rank: "03", label: "Dental Insurance Plans", queries: 55, action: "Train AI", actionVariant: "primary" },
  ];


  return (
    <div className="max-w-[1280px] mx-auto p-4 sm:p-6 lg:p-10 w-full overflow-x-hidden">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold">
          Athen IQ – Accuracy Insights
        </h1>

        <div className="flex items-center gap-3">
          <div
            className="
    flex items-center gap-2
    rounded-2xl
    bg-slate-100
    px-4 py-1.5
    w-[400px]
    border border-slate-300
    transition-all duration-200
    focus-within:border-[#5B3FD6]
    focus-within:ring-2
    focus-within:ring-[#5B3FD6]/20
  "
          >
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              search
            </span>

            <input
              placeholder="Search insights, tags, or docs..."
              className="
    bg-transparent
    w-full
    text-sm
    placeholder:text-slate-400
    outline-none
    border-0
    focus:outline-none
    focus:ring-0
    focus:border-0
  "
            />
          </div>

          <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 text-sm">
            <span className="material-symbols-outlined text-slate-500">calendar_today</span>
            Last 30 Days
          </button>

          <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 text-sm">
            <span className="material-symbols-outlined">filter_list</span>
            Filter
          </button>

          <button
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white font-semibold"
            style={{ backgroundColor: COLORS.primary }}
          >
            <span className="material-symbols-outlined">download</span>
            Export
          </button>
        </div>
      </div>

      {loading && <p className="text-sm text-slate-500 mb-4">Loading dashboard...</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-xs uppercase font-semibold text-slate-500">
              {kpi.label}
            </p>

            <div className="mt-2 flex items-end justify-between">
              <span className="text-3xl font-bold">{kpi.value}</span>

              {kpi.trend && (
                <span
                  className={`text-sm font-semibold ${kpi.trendType === 'up' ? 'text-emerald-600' : 'text-orange-600'
                    }`}
                >
                  {kpi.trend}
                </span>
              )}
            </div>

            {kpi.sub && (
              <p className="text-xs text-slate-400 mt-1">{kpi.sub}</p>
            )}

            {/* Visual placeholder (matches image) */}
            <div className="mt-4 h-10 rounded-md bg-slate-100" />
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

      <div className="mt-8 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-lg">
            Tag Intelligence & Accuracy Distribution
          </h3>
        </div>
        <div className="grid grid-cols-[2fr_1fr_1fr_2fr_2fr_1fr] px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50">
          <div>Tag Name</div>
          <div>Total Queries</div>
          <div>Accuracy</div>
          <div>Distribution</div>
          <div>Top Source</div>
          <div>Status</div>
        </div>

        {tagData.map((tag) => {
          const isOpen = expandedTag === tag.name;

          return (
            <React.Fragment key={tag.name}>
              {/* Main Row */}
              <div
                onClick={() => setExpandedTag(isOpen ? null : tag.name)}
                className="grid grid-cols-[2fr_1fr_1fr_2fr_2fr_1fr] px-6 py-4 items-center border-t border-slate-100 hover:bg-slate-50 transition cursor-pointer"
              >
                <div className="font-semibold text-slate-800 flex items-center gap-2">
                  <span className={`material-symbols-outlined text-sm transition-transform ${isOpen ? "rotate-90" : ""}`}>
                    chevron_right
                  </span>
                  {tag.name}
                </div>

                <div>{tag.total.toLocaleString()}</div>

                <div
                  className={`font-semibold ${tag.accuracy > 85
                    ? "text-emerald-600"
                    : tag.accuracy > 70
                      ? "text-amber-500"
                      : "text-red-600"
                    }`}
                >
                  {tag.accuracy}%
                </div>

                <div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full ${tag.accuracy > 85
                        ? "bg-emerald-500"
                        : tag.accuracy > 70
                          ? "bg-amber-500"
                          : "bg-red-500"
                        }`}
                      style={{ width: `${tag.distribution}%` }}
                    />
                  </div>
                </div>

                <div className="text-blue-600 text-sm">{tag.source}</div>

                <div>
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${tag.accuracy > 85
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-red-100 text-red-600"
                      }`}
                  >
                    {tag.status}
                  </span>
                </div>
              </div>

              {/* Expanded Content */}
              {isOpen && (
                <div className="bg-slate-50 border-t border-slate-200 px-6 py-6">

                  <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">

                    {/* Nested Header */}
                    <div className="grid grid-cols-[1fr_2fr_3fr_1.2fr_1fr_1.5fr_0.8fr] px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-100">
                      <div>User ID</div>
                      <div>Question</div>
                      <div>Response</div>
                      <div>Category</div>
                      <div>Confidence %</div>
                      <div>Source</div>
                      <div>Feedback</div>
                    </div>

                    {/* Row 1 */}
                    <div className="grid grid-cols-[1fr_2fr_3fr_1.2fr_1fr_1.5fr_0.8fr] px-4 py-4 items-center text-sm border-t border-slate-100">
                      <div className="text-xs text-slate-500">USR_8421</div>

                      <div className="italic text-slate-800">
                        "Is ortho covered for adults?"
                      </div>

                      <div className="text-slate-600 truncate">
                        "Ortho is covered for children under 19..."
                      </div>

                      <div>
                        <span className="text-xs bg-slate-100 px-2 py-1 rounded">
                          General Coverage
                        </span>
                      </div>

                      <div className="font-semibold text-amber-600">42%</div>

                      <div className="text-blue-600 text-xs">
                        p. 24, Handbook
                      </div>

                      <div>
                        <span className="material-symbols-outlined text-red-500 text-lg">
                          thumb_down
                        </span>
                      </div>
                    </div>

                    {/* Row 2 */}
                    <div className="grid grid-cols-[1fr_2fr_3fr_1.2fr_1fr_1.5fr_0.8fr] px-4 py-4 items-center text-sm border-t border-slate-100">
                      <div className="text-xs text-slate-500">USR_9011</div>

                      <div className="italic text-slate-800">
                        "How to submit a dental claim?"
                      </div>

                      <div className="text-slate-600 truncate">
                        "You can submit claims via the portal..."
                      </div>

                      <div>
                        <span className="text-xs bg-slate-100 px-2 py-1 rounded">
                          Processes
                        </span>
                      </div>

                      <div className="font-semibold text-emerald-600">98%</div>

                      <div className="text-blue-600 text-xs">
                        p. 12, Claims_FAQ
                      </div>

                      <div>
                        <span className="material-symbols-outlined text-emerald-500 text-lg">
                          thumb_up
                        </span>
                      </div>
                    </div>

                    {/* View All */}
                    <div className="text-center py-4 border-t border-slate-100">
                      <button className="text-sm font-semibold text-blue-600 hover:underline">
                        View All 1,820 Logs
                      </button>
                    </div>

                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}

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
