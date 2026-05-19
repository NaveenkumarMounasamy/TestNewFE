import React, { useState, useEffect, useCallback } from 'react';
import { ResponsiveContainer, Cell, PieChart, Pie, AreaChart, Area } from 'recharts';
import { getChatSummary, getChatSummaryByTag } from '../services/dashboardApi';
import type { DashboardData, OverallMetrics, AccuracyDistribution } from '../types/api';
import { kpiIcons, kpiSparkColors, upSparkline, downSparkline, tagData, kpiTooltips } from '../constants';

function DashboardPage(): React.ReactElement {

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [tagIntelligence, setTagIntelligence] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tagLoading, setTagLoading] = useState(true);
  const [expandedTag, setExpandedTag] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const getDefaultDates = () => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const fmt = (d: Date) => d.toISOString().split("T")[0];
    return { from: fmt(from), to: fmt(to) };
  };

  const defaults = getDefaultDates();
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);

  const fetchDashboard = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    setTagLoading(true);
    setLoadError(null);

    try {
      const summary = await getChatSummary(fromDate, toDate);
      setDashboardData(summary);

      const tagResponse = await getChatSummaryByTag(fromDate, toDate);

      const formattedTags = (tagResponse?.tags || []).map((item: any) => ({
        name: item.tagName || "",
        total: Number(item.totalQuestions || 0),
        accuracy: Number(item.accuracyPercentage || 0),
        source: item.topSourceDocument || "-",
        status: item.actionStatusLabel || "",
        distribution: {
          mostAccurate: Number(item.distribution?.mostAccurate || 0),
          moderatelyAccurate: Number(item.distribution?.moderatelyAccurate || 0),
          lessAccurate: Number(item.distribution?.lessAccurate || 0),
          noResponse: Number(item.distribution?.noResponse || 0),
          ambiguity: Number(item.distribution?.ambiguity || 0),
          conflict: Number(item.distribution?.conflict || 0),
        },
        logs: (item.logs || []).map((log: any) => ({
          accuray: log.accuracy || "-",
          userId: log.userName || "-",  // <-- API gives userName
          question: log.question || "",
          response: log.response || "",
          category: log.category || "-",
          confidence: Number(log.confidencePercentage || 0),
          source: log.source || "-",
          feedback:
            log.feedback === 1
              ? "positive"
              : log.feedback === 0
                ? "negative"
                : "neutral"
        })),
      }));

      setTagIntelligence(formattedTags);

    } catch (error) {
      console.error("Dashboard error:", error);
      setDashboardData(null);
      setTagIntelligence([]);
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load accuracy insights. Ensure the API exposes /api/Dashboard/chat-summary and chat-tag-intelligence.'
      );
    } finally {
      setLoading(false);
      setTagLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(from, to);
  }, [from, to, fetchDashboard]);

  function buildKpis(m: OverallMetrics) {
    const n = (v?: number) => (v ?? 0).toLocaleString();
    const p = (v?: number) => `${(v ?? 0).toFixed(2)}%`;

    return [
      { label: 'Overall Accuracy', value: p(m?.overallAccuracyPercentage), trendType: 'up', sub: 'Across all queries' },
      { label: 'Total Questions', value: n(m?.totalQuestionsCount), trendType: 'up', sub: `vs ${m?.lastMonthQuestionsFormatted ?? '0'} last mo.` },
      { label: 'Positive Feedback', value: p(m?.positiveFeedbackPercentage), trendType: 'up', sub: null },
      { label: 'Negative Feedback', value: p(m?.negativeFeedbackPercentage), trendType: 'down', sub: null },
      { label: 'No Feedback', value: p(m?.noFeedbackPercentage), trendType: 'down', sub: null },
      { label: 'No KB Response', value: n(m?.noKbResponseCount), trendType: 'down', sub: 'Unanswered queries' },
      { label: 'Ambiguity Cases', value: n(m?.ambiguityCaseCount), trendType: 'down', sub: null },
      { label: 'Conflict Cases', value: n(m?.conflictCaseCount), trendType: 'down', sub: null },
    ];
  }

  // ── Build Pie chart data from accuracyDistribution ──
  function buildAccuracyData(d: AccuracyDistribution) {
    return [
      { name: 'Most Accurate', value: d.mostAccurate, color: '#21c45d' },
      { name: 'Moderately Accurate', value: d.moderatelyAccurate, color: '#14b8a5' },
      { name: 'Less Accurate', value: d.lessAccurate, color: '#f59f0a' },
      { name: 'No Response', value: d.noResponse, color: '#fa7516' },
      { name: 'Ambiguity', value: d.ambiguity, color: '#f04343' },
      { name: 'Conflict', value: d.conflict, color: '#e11d48' },
    ].filter((item) => item.value > 0);
  }

  const kpis = dashboardData ? buildKpis(dashboardData.overallMetrics) : [];
  const accuracyData = dashboardData ? buildAccuracyData(dashboardData.accuracyDistribution) : [];
  const avgScore = dashboardData?.accuracyDistribution?.overallPercentage
    ? dashboardData.accuracyDistribution.overallPercentage.toFixed(2)
    : '0'; const knowledgeGaps = dashboardData?.knowledgeGaps ?? [];

  type KpiItem = ReturnType<typeof buildKpis>[number];

  const KpiCard = ({ kpi }: { kpi: KpiItem }) => {
    const color = kpiSparkColors[kpi.label] ?? '#93c5fd';
    return (
      <div className="group relative rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between min-h-[120px]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">{kpi.label}</p>
              {kpiTooltips[kpi.label] && (
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined text-[13px] text-slate-300 cursor-help">info</span>
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 bg-slate-800 text-white text-[11px] leading-relaxed rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-50 shadow-lg">
                    {kpiTooltips[kpi.label]}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800" />
                  </div>
                </div>
              )}
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 leading-none">{kpi.value}</p>
          </div>
          {kpiIcons[kpi.label] ? (
            <div className="size-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}40` }}>
              <span className="material-symbols-outlined text-xl" style={{ color }}>{kpiIcons[kpi.label]}</span>
            </div>
          ) : (
            <div className="w-20 h-10 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={kpi.trendType === 'up' ? upSparkline : downSparkline} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`grad-${kpi.label}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.6} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={color} dot={false} isAnimationActive={true} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="mt-3">
          {kpi.sub && <p className="text-xs text-slate-400">{kpi.sub}</p>}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto p-4 sm:p-6 lg:p-10 w-full overflow-x-hidden">

      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold">
          Athen IQ – Accuracy Insights
        </h1>

        <div className="flex items-center gap-3">

          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => {
              setFrom(e.target.value);
            }}
            className="text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-400"
          />

          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => {
              setTo(e.target.value);
            }}
            className="text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-400"
          />

          <button
            onClick={() => {
              const d = getDefaultDates();
              setFrom(d.from);
              setTo(d.to);
            }}
            title="Reset to default"
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">filter_alt_off</span>
          </button>
        </div>
      </div>

      {loadError && !loading && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {loadError}
        </div>
      )}

      {loading ? (<div className="mb-8 space-y-4">
        {/* Row 1 — 4 skeleton cards */}
        <div className="grid grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between min-h-[120px] animate-pulse">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 space-y-2">
                  <div className="h-2.5 w-24 bg-slate-200 rounded-full" />
                  <div className="h-8 w-16 bg-slate-200 rounded-lg" />
                </div>
                <div className="size-10 rounded-lg bg-slate-200 shrink-0" />
              </div>
              <div className="h-2.5 w-20 bg-slate-200 rounded-full mt-3" />
            </div>
          ))}
        </div>

        {/* Row 2 — 3 skeleton cards */}
        <div className="grid grid-cols-4 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between min-h-[120px] animate-pulse">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 space-y-2">
                  <div className="h-2.5 w-24 bg-slate-200 rounded-full" />
                  <div className="h-8 w-16 bg-slate-200 rounded-lg" />
                </div>
                <div className="size-10 rounded-lg bg-slate-200 shrink-0" />
              </div>
              <div className="h-2.5 w-20 bg-slate-200 rounded-full mt-3" />
            </div>
          ))}
        </div>

        {/* Bottom section skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col items-center animate-pulse">
            <div className="h-4 w-40 bg-slate-200 rounded-full mb-6" />
            <div className="size-44 rounded-full bg-slate-200 mb-6" />
            <div className="w-full space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex justify-between">
                  <div className="h-2.5 w-28 bg-slate-200 rounded-full" />
                  <div className="h-2.5 w-10 bg-slate-200 rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white animate-pulse">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <div className="h-4 w-56 bg-slate-200 rounded-full" />
              <div className="h-6 w-28 bg-slate-200 rounded" />
            </div>
            <div className="divide-y divide-slate-100">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between px-6 py-4 gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-2.5 w-5 bg-slate-200 rounded-full" />
                    <div className="h-2.5 w-36 bg-slate-200 rounded-full" />
                  </div>
                  <div className="h-2.5 w-16 bg-slate-200 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>)
        : (
          <>

            <div className="mb-8 space-y-4">

              {/* Row 1 — 4 cards
              <div className="grid grid-cols-4 gap-6">
                {kpis.slice(0, 4).map((kpi) => {
                  const color = kpiSparkColors[kpi.label] ?? '#93c5fd';
                  return (
                    <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between min-h-[120px]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">{kpi.label}</p>
                          <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 leading-none">{kpi.value}</p>
                        </div>
                        {kpiIcons[kpi.label] ? (
                          <div className="size-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}40` }}>
                            <span className="material-symbols-outlined text-xl" style={{ color }}>{kpiIcons[kpi.label]}</span>
                          </div>
                        ) : (
                          <div className="w-20 h-10 shrink-0">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={kpi.trendType === 'up' ? upSparkline : downSparkline} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                                <defs>
                                  <linearGradient id={`grad-${kpi.label}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={color} stopOpacity={0.6} />
                                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={color} dot={false} isAnimationActive={true} />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>
                      <div className="mt-3">
                        {kpi.trend && (
                          <span className={`text-xs font-semibold flex items-center gap-0.5 ${kpi.trendType === 'up' ? 'text-emerald-600' : 'text-orange-500'}`}>
                            <span className="material-symbols-outlined text-sm leading-none">{kpi.trendType === 'up' ? 'trending_up' : 'trending_down'}</span>
                            {kpi.trend}
                          </span>
                        )}
                        {kpi.sub && <p className="text-xs text-slate-400">{kpi.sub}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
              Row 2 — 3 cards, same grid-cols-4 so all cards identical width
              <div className="grid grid-cols-4 gap-6">
                {kpis.slice(4).map((kpi) => {
                  const color = kpiSparkColors[kpi.label] ?? '#93c5fd';
                  return (
                    <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between min-h-[120px]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">{kpi.label}</p>
                          <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 leading-none">{kpi.value}</p>
                        </div>
                        {kpiIcons[kpi.label] ? (
                          <div className="size-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}40` }}>
                            <span className="material-symbols-outlined text-xl" style={{ color }}>{kpiIcons[kpi.label]}</span>
                          </div>
                        ) : (
                          <div className="w-20 h-10 shrink-0">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={kpi.trendType === 'up' ? upSparkline : downSparkline} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                                <defs>
                                  <linearGradient id={`grad-${kpi.label}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={color} stopOpacity={0.6} />
                                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={color} dot={false} isAnimationActive={true} />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>
                      <div className="mt-3">
                        {kpi.trend && (
                          <span className={`text-xs font-semibold flex items-center gap-0.5 ${kpi.trendType === 'up' ? 'text-emerald-600' : 'text-orange-500'}`}>
                            <span className="material-symbols-outlined text-sm leading-none">{kpi.trendType === 'up' ? 'trending_up' : 'trending_down'}</span>
                            {kpi.trend}
                          </span>
                        )}
                        {kpi.sub && <p className="text-xs text-slate-400">{kpi.sub}</p>}
                      </div>
                    </div>
                  );
                })}
              </div> */}

              <div className="grid grid-cols-4 gap-6">
                {kpis.slice(0, 4).map((kpi) => <KpiCard kpi={kpi} />)}
              </div>

              <div className="grid grid-cols-4 gap-6">
                {kpis.slice(4).map((kpi) => <KpiCard kpi={kpi} />)}
              </div>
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
                  <h3 title="Knowledge Gaps (Top 10 No KB Response Tags)" className="font-bold text-base sm:text-lg">
                    Knowledge Gaps (Top 10 No KB Response Tags)
                    {/* <span className="text-slate-400 font-normal text-xs sm:text-sm">(Top 10 No KB Response Tags)</span> */}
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
                          <span className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{gap.tagName}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-slate-400 whitespace-nowrap">{gap.count} queries</span>
                          {/* {gap.actionVariant === "primary" ? (
                      <button className="text-xs font-semibold px-3 py-1 rounded-md bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap">
                        {gap.action}
                      </button>
                    ) : (
                      <button className="text-xs font-semibold px-3 py-1 rounded-md border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">
                        {gap.action}
                      </button>
                    )} */}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* AI Suggested Action panel */}
                  <div className="lg:w-[300px] shrink-0 bg-slate-50 dark:bg-slate-800/50 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="material-symbols-outlined text-blue-600 dark:text-blue-400 text-xl">auto_awesome</span>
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
            {/* ── Tag Intelligence & Accuracy Distribution Grid ── */}
            <div className="mt-8 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-lg">
                  Tag Intelligence & Accuracy Distribution
                </h3>
              </div>

              {/* Header */}
              <div className="grid grid-cols-[2fr_1fr_1fr_2fr_2fr_1fr] px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50">
                <div>Tag Name</div>
                <div>Total Queries</div>
                <div>Accuracy</div>
                <div>Distribution</div>
                <div>Top Source</div>
                <div>Status</div>
              </div>

              {tagIntelligence.map((tag) => {
                const isOpen = expandedTag === tag.name;

                return (
                  <React.Fragment key={tag.name}>
                    {/* Main Row */}
                    <div
                      onClick={() => setExpandedTag(isOpen ? null : tag.name)}
                      className="grid grid-cols-[2fr_1fr_1fr_2fr_2fr_1fr] px-6 py-4 items-center border-t border-slate-100 hover:bg-slate-50 transition cursor-pointer"
                    >
                      {/* Tag Name */}
                      <div className="font-semibold text-slate-800 flex items-center gap-2">
                        <span
                          className={`material-symbols-outlined text-sm transition-transform ${isOpen ? "rotate-90" : ""
                            }`}
                        >
                          chevron_right
                        </span>
                        {tag.name}
                      </div>

                      {/* Total */}
                      <div className="text-slate-700">
                        {(tag.total ?? 0).toLocaleString()}          </div>

                      {/* Accuracy */}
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

                      {/* 🔥 Segmented Distribution (UNCHANGED) */}
                      <div>
                        <div className="flex h-2 w-40 rounded-full overflow-hidden bg-slate-100">
                          {[
                            { value: tag.distribution?.mostAccurate, color: "#22c55e" },
                            { value: tag.distribution?.moderatelyAccurate, color: "#14b8a6" },
                            { value: tag.distribution?.lessAccurate, color: "#f59e0b" },
                            { value: tag.distribution?.noResponse, color: "#fb923c" },
                            { value: tag.distribution?.ambiguity, color: "#ef4444" },
                            { value: tag.distribution?.conflict, color: "#be123c" },
                          ]
                            .filter((item) => item.value > 0)
                            .map((item, idx) => (
                              <div
                                key={idx}
                                style={{
                                  width: `${item.value}%`,
                                  backgroundColor: item.color,
                                }}
                              />
                            ))}
                        </div>
                      </div>

                      {/* Top Source */}
                      <div className="text-blue-600 text-sm">
                        {tag.source}
                      </div>

                      {/* Status */}
                      <div>
                        <span
                          className={`text-xs font-semibold px-2 py-1 rounded ${tag.accuracy > 85
                              ? "bg-emerald-100 text-emerald-700"
                              : tag.accuracy > 50
                                ? "bg-amber-100 text-amber-700"
                                : "bg-red-100 text-red-600"
                            }`}
                        >
                          {tag.status}
                        </span>
                      </div>
                    </div>

                    {/* Expanded Section (Flat continuation style) */}
                    {isOpen && (
                      <div className="bg-slate-50 border-t border-slate-200 px-6 py-6">

                        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">

                          {/* Nested Header */}
                          <div className="grid grid-cols-[1fr_2fr_3fr_1.2fr_1fr_1.5fr_0.8fr] px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-100">
                            <div>User Name</div>
                            <div>Question</div>
                            <div>Response</div>
                            <div>Accuracy</div>
                            <div>Confidence %</div>
                            <div>Source</div>
                            <div>Feedback</div>
                          </div>

                          {tag.logs?.map((log, index) => (
                            <div
                              key={index}
                              className="grid grid-cols-[1fr_2fr_3fr_1.2fr_1fr_1.5fr_0.8fr] px-4 py-4 items-center text-sm border-t border-slate-100"
                            >
                              <div className="text-xs text-slate-500">
                                {log.userId}
                              </div>

                              <div className="italic text-slate-800">
                                {log.question}
                              </div>

                              <div className="text-slate-600 truncate">
                                {log.response}
                              </div>

                              <div>
                                <span className="text-xs  whitespace-nowrap bg-slate-100 px-2 py-1 rounded inline-block">
                                  {log.accuray}
                                </span>
                              </div>

                              <div
                                className={`font-semibold ${log.confidence === 0
                                    ? ""
                                    : log.confidence > 85
                                      ? "text-emerald-600"
                                      : log.confidence > 70
                                        ? "text-amber-500"
                                        : "text-red-600"
                                  }`}
                              >
                                {log.confidence === 0 ? "-" : `${log.confidence}%`}
                              </div>

                              <div className="text-blue-600 text-xs">
                                {log.source}
                              </div>

                              <div>
                                <span
                                  className={`material-symbols-outlined text-lg ${log.feedback === "negative"
                                      ? "text-red-500"
                                      : log.feedback === "positive"
                                        ? "text-emerald-500"
                                        : "text-gray-400"
                                    }`}
                                >
                                  {log.feedback === "negative"
                                    ? "thumb_down"
                                    : log.feedback === "positive"
                                      ? "thumb_up"
                                      : "remove"}
                                </span>
                              </div>
                            </div>
                          ))}

                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </>)}
    </div>
  );
}

export default DashboardPage;