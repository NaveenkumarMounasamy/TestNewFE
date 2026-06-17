import React, { useState, useEffect, useCallback } from 'react';
import { feedbackIcon, feedbackColorClass, formatFeedbackLabel } from '../utils/feedbackFormatter';
import { DASHBOARD_LABELS } from '../utils/dashboardLabels';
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
  const [tagLogPages, setTagLogPages] = useState<Record<string, number>>({});
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);
  const gapSectionRef = React.useRef<HTMLDivElement>(null);

  const getDefaultDates = () => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    const fmt = (d: Date) => {
      const offset = d.getTimezoneOffset() * 60000;
      return new Date(d.getTime() - offset).toISOString().split("T")[0];
    };
    return { from: fmt(from), to: fmt(now) };
  };

  const defaults = getDefaultDates();
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [sourceFilter, setSourceFilter] = useState("All Results");
  const [sortOrder, setSortOrder] = useState("Highest Score");

  // Helper to convert YYYY-MM-DD to a timezone-aware ISO string for the backend
  const toLocalISO = useCallback((dateStr: string, isEnd: boolean) => {
    if (!dateStr) return dateStr;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return dateStr;

    if (isEnd) {
      d.setHours(23, 59, 59, 999);
    } else {
      d.setHours(0, 0, 0, 0);
    }

    const offset = d.getTimezoneOffset();
    const sign = offset > 0 ? '-' : '+';
    const absOffset = Math.abs(offset);
    const hours = String(Math.floor(absOffset / 60)).padStart(2, '0');
    const minutes = String(absOffset % 60).padStart(2, '0');
    
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${hours}:${minutes}`;
  }, []);

  // Timezone-aware today string — prevents UTC vs local day mismatch (e.g. IST UTC+5:30)
  const localToday = React.useMemo(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().split('T')[0];
  }, []);

  const fetchDashboard = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    setLoadError(null);

    try {
      const summary = await getChatSummary(fromDate, toDate);
      setDashboardData(summary);
    } catch (error) {
      console.error("Dashboard KPI error:", error);
      setDashboardData(null);
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load accuracy insights.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTags = useCallback(async (fromDate: string, toDate: string, srcFilter: string) => {
    setTagLoading(true);
    try {
      const tagResponse = await getChatSummaryByTag(fromDate, toDate, srcFilter);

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
          userId: log.userName || "-",
          question: log.question || "",
          response: log.response || "",
          category: log.category || "-",
          confidence: Number(log.confidencePercentage || 0),
          source: log.source || "-",
          // null = no feedback given — single canonical signal, UI applies no extra fallback
          feedback:
            log.feedback === 1
              ? "positive"
              : log.feedback === 0
                ? "negative"
                : null,
        })),
      }));

      setTagIntelligence(formattedTags);
    } catch (error) {
      console.error("Tag intelligence error:", error);
      setTagIntelligence([]);
    } finally {
      setTagLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(toLocalISO(from, false), toLocalISO(to, true));
  }, [from, to, fetchDashboard, toLocalISO]);

  useEffect(() => {
    fetchTags(toLocalISO(from, false), toLocalISO(to, true), sourceFilter);
  }, [from, to, sourceFilter, fetchTags, toLocalISO]);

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
  function buildAccuracyData(d?: AccuracyDistribution) {
    if (!d) return [];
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
    : '0';
  const knowledgeGaps = dashboardData?.knowledgeGaps ?? [];

  // Derive AI suggestion client-side from live knowledgeGaps data
  const computedAiSuggestion = React.useMemo(() => {
    if (!dashboardData) return null;
    const gaps = dashboardData.knowledgeGaps ?? [];
    // Prefer backend-provided suggestion if available
    if (dashboardData.aiSuggestion) return dashboardData.aiSuggestion;
    if (gaps.length === 0) return 'All topics are currently well-supported by the knowledge base. No immediate action required.';
    const topGap = gaps[0];
    const totalGapQueries = gaps.reduce((sum, g) => sum + g.count, 0);
    return `Detected ${topGap.count} unanswered queries in "${topGap.tagName}" (${totalGapQueries} total across ${gaps.length} gap${gaps.length > 1 ? 's' : ''}). Recommend uploading or normalizing knowledge base documents for this domain to improve coverage and reduce escalations.`;
  }, [dashboardData]);

  type KpiItem = ReturnType<typeof buildKpis>[number];

  const KpiCard = ({ kpi }: { kpi: KpiItem }) => {
    const color = kpiSparkColors[kpi.label] ?? '#93c5fd';
    const safeId = kpi.label.replace(/\s+/g, '-');
    return (
      <div className="group relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between min-h-[140px] hover:shadow-xl hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300">
        <div className="flex items-start justify-between gap-4 relative z-10">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{kpi.label}</p>
              {kpiTooltips[kpi.label] && (
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined text-[14px] text-slate-300 hover:text-slate-500 cursor-help transition-colors">info</span>
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-slate-800 dark:bg-slate-700 text-white text-xs font-medium leading-relaxed rounded-xl px-4 py-3 opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 z-50 shadow-xl">
                    {kpiTooltips[kpi.label]}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800 dark:border-t-slate-700" />
                  </div>
                </div>
              )}
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{kpi.value}</p>
          </div>
          {kpiIcons[kpi.label] ? (
            <div className="size-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}15`, color: color }}>
              <span className="material-symbols-outlined text-[24px]">{kpiIcons[kpi.label]}</span>
            </div>
          ) : (
            <div className="w-24 h-12 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={kpi.trendType === 'up' ? upSparkline : downSparkline} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`grad-${safeId}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#grad-${safeId})`} dot={false} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="mt-4 flex items-center gap-1.5">
          {kpi.sub && (
            <>
              <span className={`material-symbols-outlined text-[14px] ${kpi.trendType === 'up' ? 'text-emerald-500' : 'text-rose-500'}`}>
                {kpi.trendType === 'up' ? 'trending_up' : 'trending_down'}
              </span>
              <p className="text-xs font-semibold text-slate-500">{kpi.sub}</p>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto p-4 sm:p-6 lg:p-10 w-full overflow-x-hidden">

      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            AthenIQ
            <span className="text-slate-400 font-light mx-2">–</span>
            Accuracy Insights
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Enterprise AI Telemetry & Confidence Tracking
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <input
              id="dashboard-from-date"
              type="date"
              value={from}
              max={localToday}
              onChange={(e) => {
                let newFrom = e.target.value;
                if (!newFrom) {
                  newFrom = getDefaultDates().from;
                }
                setFrom(newFrom);
                if (newFrom && to && newFrom > to) {
                  setTo(newFrom);
                }
              }}
              className="text-sm font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#240A6B] dark:focus:ring-indigo-500 cursor-pointer [&::-webkit-clear-button]:hidden [&::-webkit-inner-spin-button]:hidden [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-datetime-edit-fields-wrapper]:p-0"
            />
            <span className="text-slate-400 font-black text-sm">→</span>
            <input
              id="dashboard-to-date"
              type="date"
              value={to}
              min={from}
              max={localToday}
              onChange={(e) => {
                let newTo = e.target.value;
                if (!newTo) {
                  newTo = getDefaultDates().to;
                }
                setTo(newTo);
              }}
              className="text-sm font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#240A6B] dark:focus:ring-indigo-500 cursor-pointer disabled:opacity-50 [&::-webkit-clear-button]:hidden [&::-webkit-inner-spin-button]:hidden [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-datetime-edit-fields-wrapper]:p-0"
            />
          </div>

          <button
            onClick={() => {
              const d = getDefaultDates();
              setFrom(d.from);
              setTo(d.to);
            }}
            title="Reset to default"
            className="flex items-center justify-center p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">filter_alt_off</span>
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
                  <div className="min-w-0">
                    <h3 className="font-bold text-base sm:text-lg text-slate-800 dark:text-slate-100">
                      Knowledge Gaps & Content Coverage
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Top topics with low-confidence or unanswered queries needing documentation.
                    </p>
                  </div>
                  {knowledgeGaps.length > 0 && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 border border-red-200 bg-red-50 rounded px-2.5 py-1 whitespace-nowrap">
                      Priority Action Needed
                    </span>
                  )}
                </div>

                {/* Body */}
                <div className="p-4 sm:p-6 flex flex-col gap-6 flex-1">
                  {/* AI Suggested Action Banner */}
                  {!suggestionDismissed && computedAiSuggestion && (
                    <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      <div className="flex gap-3 items-start min-w-0">
                        <span className="material-symbols-outlined text-blue-600 dark:text-blue-400 text-xl shrink-0 mt-0.5">auto_awesome</span>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-0.5">
                            AI Suggested Action
                          </h4>
                          {loading ? (
                            <div className="space-y-1.5 animate-pulse w-48 mt-1">
                              <div className="h-2 bg-blue-100 dark:bg-blue-900/40 rounded-full w-full" />
                              <div className="h-2 bg-blue-100 dark:bg-blue-900/40 rounded-full w-4/5" />
                            </div>
                          ) : (
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                              {computedAiSuggestion}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full md:w-auto shrink-0 self-stretch md:self-auto justify-end">
                        <button
                          onClick={() => {
                            gapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs font-semibold transition-all shadow-sm shadow-blue-500/10 hover:shadow-blue-500/20 whitespace-nowrap"
                        >
                          View Tag Intelligence
                        </button>
                        <button
                          onClick={() => setSuggestionDismissed(true)}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Dismiss suggestion"
                        >
                          <span className="material-symbols-outlined text-base leading-none">close</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Gap list */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {knowledgeGaps.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-slate-400 dark:text-slate-600">
                        <span className="material-symbols-outlined text-4xl mb-2 text-green-500">check_circle</span>
                        <p className="text-sm font-medium">No critical knowledge gaps detected.</p>
                      </div>
                    ) : (
                      knowledgeGaps.map((gap) => {
                        const maxCount = Math.max(...knowledgeGaps.map((g) => g.count), 1);
                        const pct = (gap.count / maxCount) * 100;
                        return (
                          <div key={gap.rank} className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0 gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="size-6 rounded-full bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold text-xs flex items-center justify-center shrink-0 border border-slate-100 dark:border-slate-800">
                                {gap.rank}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{gap.tagName}</p>
                                <div className="w-full bg-slate-100 dark:bg-slate-800/60 h-1.5 rounded-full mt-1.5 overflow-hidden max-w-md">
                                  <div className="bg-indigo-500 dark:bg-indigo-400 h-full rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-850 px-2.5 py-1 rounded-full whitespace-nowrap">
                                {gap.count} queries
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {suggestionDismissed && computedAiSuggestion && (
                    <div className="flex justify-end pt-1">
                      <button
                        onClick={() => setSuggestionDismissed(false)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">auto_awesome</span>
                        Show AI Suggestion
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Tag Intelligence & Accuracy Distribution Grid ── */}
            <div ref={gapSectionRef} className="mt-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-850 flex flex-col md:flex-row items-center justify-between gap-4">
                <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">
                  Tag Intelligence & Accuracy Distribution
                </h3>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">filter_alt</span>
                    <select
                      value={sourceFilter}
                      onChange={(e) => setSourceFilter(e.target.value)}
                      className="appearance-none pl-10 pr-10 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all cursor-pointer"
                    >
                      <option value="All Results">All Sources</option>
                      <option value="Knowledge Base">Knowledge Base</option>
                      <option value="AI Generated">AI Generated</option>
                      <option value="Conversations">Conversations</option>
                      <option value="External Sources">External Sources</option>
                    </select>
                  </div>

                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">sort</span>
                    <select
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value)}
                      className="appearance-none pl-10 pr-10 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all cursor-pointer"
                    >
                      <option value="Highest Score">Highest Score</option>
                      <option value="Lowest Score">Lowest Score</option>
                      <option value="Source Type">Source Grouping</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto custom-scrollbar w-full">
                <div className="min-w-[900px]">
                  {/* Header */}
                  <div className="grid grid-cols-[2fr_1fr_1fr_2fr_2fr_1fr] px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50">
                    <div>Tag Name</div>
                    <div>Total Queries</div>
                    <div>Accuracy</div>
                    <div>Distribution</div>
                    <div>Top Source</div>
                    <div>Status</div>
                  </div>

                  {tagLoading ? (
                    <div className="px-6 py-16 text-center text-slate-500 flex flex-col items-center justify-center gap-4">
                      <div className="size-8 border-[3px] border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
                      <p className="text-sm font-semibold tracking-wide">Refreshing Intelligence Data...</p>
                    </div>
                  ) : tagIntelligence.length === 0 ? (
                    <div className="px-6 py-12 text-center text-slate-500 flex flex-col items-center gap-2">
                      <span className="material-symbols-outlined text-4xl text-slate-300">search_off</span>
                      <p className="text-sm font-semibold">No tag intelligence data available for the selected filters.</p>
                    </div>
                  ) : (
                    tagIntelligence.map((tag) => {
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

                            {/* 🔥 Segmented Distribution */}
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
                            <div className="bg-slate-50 border-t border-slate-200 px-6 py-6 shadow-inner">
                              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                                <div className="overflow-x-auto custom-scrollbar w-full">
                                  <div className="min-w-[1100px]">
                                    {/* Nested Header */}
                                    {/* Column headers sourced from DASHBOARD_LABELS — single source of truth shared with the popup/modal */}
                                    <div className="grid grid-cols-[1.5fr_2.5fr_3fr_1fr_1fr_1.5fr_0.8fr] gap-4 px-6 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-500 bg-slate-50 border-b border-slate-200">
                                      <div>{DASHBOARD_LABELS.USER_NAME}</div>
                                      <div>{DASHBOARD_LABELS.QUESTION}</div>
                                      <div>{DASHBOARD_LABELS.RESPONSE}</div>
                                      <div>{DASHBOARD_LABELS.ACCURACY}</div>
                                      <div>{DASHBOARD_LABELS.CONFIDENCE}</div>
                                      <div>{DASHBOARD_LABELS.SOURCE}</div>
                                      <div className="text-center">{DASHBOARD_LABELS.FEEDBACK}</div>
                                    </div>

                                    <div className="divide-y divide-slate-100">
                                      {(() => {
                                        const PAGE_SIZE = 10;
                                        const currentPage = tagLogPages[tag.name] || 1;
                                        const sortedLogs = [...(tag.logs || [])].sort((a: any, b: any) => {
                                          if (sortOrder === "Highest Score") return b.confidence - a.confidence;
                                          if (sortOrder === "Lowest Score") return a.confidence - b.confidence;
                                          if (sortOrder === "Source Type") return a.source.localeCompare(b.source);
                                          return 0;
                                        });
                                        const totalPages = Math.ceil(sortedLogs.length / PAGE_SIZE);
                                        const paginatedLogs = sortedLogs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

                                        return (
                                          <>
                                            {paginatedLogs.map((log: any, index: number) => (
                                              <div
                                                key={index}
                                                onClick={() => setSelectedLog(log)}
                                                className="grid grid-cols-[1.5fr_2.5fr_3fr_1fr_1fr_1.5fr_0.8fr] gap-4 px-6 py-4 items-start hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                                              >
                                                {/* User Name — primary identifier column */}
                                                <div className="tbl-cell-primary dark:text-slate-200 truncate" title={log.userId}>
                                                  {log.userId}
                                                </div>

                                                {/* Question — standard data cell, italic for readability */}
                                                <div className="tbl-cell dark:text-slate-300 italic line-clamp-3" title={log.question}>
                                                  {log.question}
                                                </div>

                                                {/* Response — standard data cell */}
                                                <div className="tbl-cell dark:text-slate-300 line-clamp-3" title={log.response}>
                                                  {log.response}
                                                </div>

                                                <div className="min-w-0 pt-0.5">
                                                  <span className="text-[11px] font-bold tracking-wide whitespace-nowrap bg-slate-100 text-slate-600 px-2 py-1 rounded-md border border-slate-200 block truncate">
                                                    {log.accuray}
                                                  </span>
                                                </div>

                                                <div
                                                  className={`font-bold pt-0.5 whitespace-nowrap ${log.confidence === 0
                                                      ? "text-slate-400"
                                                      : log.confidence > 85
                                                        ? "text-emerald-600"
                                                        : log.confidence > 70
                                                          ? "text-amber-500"
                                                          : "text-red-600"
                                                    }`}
                                                >
                                                  {log.confidence === 0 ? "-" : `${log.confidence}%`}
                                                </div>

                                                {/* Source — link/actionable cell */}
                                                <div className="tbl-cell-link dark:text-blue-400 pt-0.5 truncate" title={log.source}>
                                                  {log.source}
                                                </div>

                                                <div className="flex justify-center pt-0.5">
                                                  {feedbackIcon(log.feedback) ? (
                                                    <span
                                                      className={`material-symbols-outlined text-[18px] ${feedbackColorClass(log.feedback)}`}
                                                    >
                                                      {feedbackIcon(log.feedback)}
                                                    </span>
                                                  ) : (
                                                    <span className="text-slate-400 text-sm font-semibold">-</span>
                                                  )}
                                                </div>
                                              </div>
                                            ))}
                                            {totalPages > 0 && (
                                              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50/50">
                                                <span className="text-xs text-slate-500 font-medium">
                                                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, sortedLogs.length)} of {sortedLogs.length} logs
                                                </span>
                                                <div className="flex items-center gap-2">
                                                  <button
                                                    disabled={currentPage === 1}
                                                    onClick={(e) => { e.stopPropagation(); setTagLogPages(prev => ({ ...prev, [tag.name]: Math.max(1, currentPage - 1) })); }}
                                                    className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-30 transition-colors"
                                                  >
                                                    <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                                                  </button>
                                                  <span className="text-xs font-bold text-slate-600 px-2">
                                                    {currentPage} / {totalPages}
                                                  </span>
                                                  <button
                                                    disabled={currentPage === totalPages}
                                                    onClick={(e) => { e.stopPropagation(); setTagLogPages(prev => ({ ...prev, [tag.name]: Math.min(totalPages, currentPage + 1) })); }}
                                                    className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-30 transition-colors"
                                                  >
                                                    <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                                                  </button>
                                                </div>
                                              </div>
                                            )}
                                          </>
                                        );
                                      })()}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </>)}

      {/* ── Log Details Modal ── */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">forum</span>
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Interaction Detail</h3>
                  <p className="text-xs font-medium text-slate-500">{selectedLog.userId}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedLog(null)}
                className="size-8 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto custom-scrollbar space-y-6">
              
              {/* Question */}
              <div className="bg-[#F8F9FC] dark:bg-slate-800/50 rounded-xl p-5 border border-slate-100 dark:border-slate-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <span className="material-symbols-outlined text-sm text-[#240A6B] dark:text-indigo-400">help</span>
                  {/* Bug 60: Match popup label with table column header name "Question" */}
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Question</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed italic text-[15px]">
                  "{selectedLog.question}"
                </p>
              </div>

              {/* Response — label sourced from DASHBOARD_LABELS.RESPONSE to match the table column header */}
              <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <span className="material-symbols-outlined text-sm text-emerald-600 dark:text-emerald-400">auto_awesome</span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{DASHBOARD_LABELS.RESPONSE}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-[14px] whitespace-pre-wrap">
                  {selectedLog.response}
                </p>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                <div className="flex flex-col gap-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Accuracy</span>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{selectedLog.accuray}</span>
                </div>
                
                <div className="flex flex-col gap-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Confidence</span>
                  <span className={`text-sm font-bold ${selectedLog.confidence > 85 ? "text-emerald-600" : selectedLog.confidence > 70 ? "text-amber-500" : "text-red-600"}`}>
                    {selectedLog.confidence === 0 ? "-" : `${selectedLog.confidence}%`}
                  </span>
                </div>

                <div className="flex flex-col gap-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Source</span>
                  <span className="text-sm font-semibold text-blue-600 dark:text-blue-400 truncate" title={selectedLog.source}>
                    {selectedLog.source}
                  </span>
                </div>

                <div className="flex flex-col gap-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Feedback</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {/* Single conditional render — never shows both icon and "-" simultaneously.
                        Root cause of QA bug (26/5): "remove" icon (renders as −) was shown
                        beside the hard-coded "-" text, producing the visual "- -". */}
                    {feedbackIcon(selectedLog.feedback) ? (
                      <>
                        <span
                          className={`material-symbols-outlined text-[16px] ${feedbackColorClass(selectedLog.feedback)}`}
                        >
                          {feedbackIcon(selectedLog.feedback)}
                        </span>
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 capitalize">
                          {formatFeedbackLabel(selectedLog.feedback)}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        -
                      </span>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
          {/* Backdrop click handler */}
          <div className="fixed inset-0 -z-10" onClick={() => setSelectedLog(null)} />
        </div>
      )}

    </div>
  );
}

export default DashboardPage;