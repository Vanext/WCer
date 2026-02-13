'use client';

import React, { useState, useEffect } from 'react';
import {
    LineChart, Line, AreaChart, Area,
    XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import type { Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';

interface HistoryPoint {
    created_at: string;
    net_liquidity: number | null;
    yield_10y: number | null;
    vix: number | null;
    vvix: number | null;
    spy_price: number | null;
    hyg_tlt_ratio: number | null;
    rsp_spy_ratio: number | null;
}

interface Props {
    locale: Locale;
}

const CHART_CONFIGS = [
    { key: 'net_liquidity', color: '#3b82f6', labelEn: 'Net Liquidity (B)', labelZh: '净流动性 (B)' },
    { key: 'spy_price', color: '#22c55e', labelEn: 'SPY Price', labelZh: 'SPY 价格' },
    { key: 'vix', color: '#ef4444', labelEn: 'VIX', labelZh: 'VIX 恐慌指数' },
    { key: 'vvix', color: '#f59e0b', labelEn: 'VVIX', labelZh: 'VVIX' },
    { key: 'yield_10y', color: '#a855f7', labelEn: '10Y Yield (%)', labelZh: '10年期收益率 (%)' },
    { key: 'hyg_tlt_ratio', color: '#06b6d4', labelEn: 'HYG/TLT Ratio', labelZh: 'HYG/TLT 比率' },
    { key: 'rsp_spy_ratio', color: '#ec4899', labelEn: 'RSP/SPY Ratio', labelZh: 'RSP/SPY 广度' },
] as const;

type RangeOption = 30 | 60 | 90;

export default function TrendCharts({ locale }: Props) {
    const [data, setData] = useState<HistoryPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [range, setRange] = useState<RangeOption>(30);
    const [error, setError] = useState<string | null>(null);

    const t = dict[locale];

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await fetch(`/api/market-history?days=${range}`);
                const json = await res.json();
                if (json.error && json.data.length === 0) {
                    setError(json.error);
                } else {
                    setData(json.data || []);
                    setError(null);
                }
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Failed to load history');
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [range]);

    // Format dates for X axis
    const formatDate = (dateStr: string) => {
        const d = new Date(dateStr);
        return `${d.getMonth() + 1}/${d.getDate()}`;
    };

    const formatDateTime = (dateStr: string) => {
        const d = new Date(dateStr);
        return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    };

    if (loading) {
        return (
            <div className="mt-8 border-t border-slate-800/60 pt-6">
                <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-4 h-4 text-slate-500 animate-pulse" />
                    <span className="text-sm text-slate-500">{t.loading}</span>
                </div>
            </div>
        );
    }

    if (error || data.length === 0) {
        return (
            <div className="mt-8 border-t border-slate-800/60 pt-6">
                <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-4 h-4 text-slate-600" />
                    <h2 className="text-sm font-semibold text-slate-500">{t.trendTitle}</h2>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/30 p-6 text-center">
                    <p className="text-sm text-slate-600">
                        {error === 'Supabase not configured'
                            ? (locale === 'zh'
                                ? '📊 配置 Supabase 后即可查看历史趋势。请在 .env.local 中设置 SUPABASE_URL 和 SUPABASE_ANON_KEY。'
                                : '📊 Configure Supabase to view historical trends. Set SUPABASE_URL and SUPABASE_ANON_KEY in .env.local.')
                            : t.noHistory}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="mt-8 border-t border-slate-800/60 pt-6">
            {/* Header + range toggle */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-blue-400" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-300">{t.trendTitle}</h2>
                        <p className="text-[10px] text-slate-600">{t.trendSubtitle}</p>
                    </div>
                </div>

                {/* Range buttons */}
                <div className="flex gap-1">
                    {([30, 60, 90] as RangeOption[]).map((d) => (
                        <button
                            key={d}
                            onClick={() => setRange(d)}
                            className={`px-2 py-1 text-[10px] rounded border transition-colors ${range === d
                                ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                                : 'border-slate-700 bg-slate-800/50 text-slate-500 hover:text-slate-400'
                                }`}
                        >
                            {d === 30 ? t.range30d : d === 60 ? t.range60d : t.range90d}
                        </button>
                    ))}
                </div>
            </div>

            {/* Chart grid: 2 columns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {CHART_CONFIGS.map((cfg) => {
                    const label = locale === 'zh' ? cfg.labelZh : cfg.labelEn;
                    const chartData = data
                        .filter((d) => d[cfg.key as keyof HistoryPoint] !== null)
                        .map((d) => ({
                            date: d.created_at,
                            value: d[cfg.key as keyof HistoryPoint] as number,
                        }));

                    if (chartData.length < 2) return null;

                    // Calculate unique ticks (one per day - latest) to avoid duplicate labels
                    const uniqueDateTicks = Array.from(
                        chartData.reduce((map, item) => {
                            const day = new Date(item.date).toLocaleDateString();
                            map.set(day, item.date); // Overwrite keeps the last one
                            return map;
                        }, new Map<string, string>()).values()
                    ).sort();

                    const isArea = cfg.key === 'net_liquidity' || cfg.key === 'spy_price';

                    return (
                        <div
                            key={cfg.key}
                            className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                        >
                            <p className="text-[11px] font-medium text-slate-400 mb-3 uppercase tracking-wider">
                                {label}
                            </p>
                            <div className="h-40">
                                <ResponsiveContainer width="100%" height="100%">
                                    {isArea ? (
                                        <AreaChart data={chartData}>
                                            <defs>
                                                <linearGradient id={`trend-${cfg.key}`} x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor={cfg.color} stopOpacity={0.25} />
                                                    <stop offset="100%" stopColor={cfg.color} stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                            <XAxis
                                                dataKey="date"
                                                ticks={uniqueDateTicks}
                                                tickFormatter={formatDate}
                                                tick={{ fontSize: 9, fill: '#475569' }}
                                                axisLine={{ stroke: '#1e293b' }}
                                                tickLine={false}
                                                minTickGap={30}
                                            />
                                            <YAxis
                                                domain={['dataMin', 'dataMax']}
                                                tick={{ fontSize: 9, fill: '#475569' }}
                                                axisLine={false}
                                                tickLine={false}
                                                width={50}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: '#0f172a',
                                                    border: '1px solid #334155',
                                                    borderRadius: '8px',
                                                    fontSize: '11px',
                                                    color: '#e2e8f0',
                                                }}
                                                labelFormatter={formatDateTime}
                                                formatter={(value: number) => [value.toFixed(2), label]}
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="value"
                                                stroke={cfg.color}
                                                strokeWidth={1.5}
                                                fill={`url(#trend-${cfg.key})`}
                                                dot={false}
                                            />
                                        </AreaChart>
                                    ) : (
                                        <LineChart data={chartData}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                            <XAxis
                                                dataKey="date"
                                                ticks={uniqueDateTicks}
                                                tickFormatter={formatDate}
                                                tick={{ fontSize: 9, fill: '#475569' }}
                                                axisLine={{ stroke: '#1e293b' }}
                                                tickLine={false}
                                                minTickGap={30}
                                            />
                                            <YAxis
                                                domain={['dataMin', 'dataMax']}
                                                tick={{ fontSize: 9, fill: '#475569' }}
                                                axisLine={false}
                                                tickLine={false}
                                                width={50}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: '#0f172a',
                                                    border: '1px solid #334155',
                                                    borderRadius: '8px',
                                                    fontSize: '11px',
                                                    color: '#e2e8f0',
                                                }}
                                                labelFormatter={formatDateTime}
                                                formatter={(value: number) => [value.toFixed(2), label]}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="value"
                                                stroke={cfg.color}
                                                strokeWidth={1.5}
                                                dot={false}
                                            />
                                        </LineChart>
                                    )}
                                </ResponsiveContainer>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
