'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Globe, Activity, Clock } from 'lucide-react';
import LiquidityPanel from './LiquidityPanel';
import MarketStructurePanel from './MarketStructurePanel';
import SentimentPanel from './SentimentPanel';
import MarketClimateBanner from './MarketClimateBanner';
import DefensiveAssetsPanel from './DefensiveAssetsPanel';
import TrendCharts from './TrendCharts';
import { ThemeToggle } from './ThemeToggle';
import type { MarketData, Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';

// const REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

export default function Dashboard() {
    const [data, setData] = useState<MarketData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [locale, setLocale] = useState<Locale>('en');
    const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
    const [countdown, setCountdown] = useState(300);

    const t = dict[locale];

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/market-data');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json: MarketData = await res.json();
            setData(json);
            setLastRefresh(new Date());
            setCountdown(300);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unknown error');
        } finally {
            setLoading(false);
        }
    }, []);

    /**
     * 初始化与轮询逻辑
     * 每秒更新倒计时，倒计时结束时触发重刷
     */
    useEffect(() => {
        fetchData();
        const timer = setInterval(() => {
            setCountdown((prev) => {
                if (prev <= 1) {
                    fetchData();
                    return 300;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [fetchData]);

    const toggleLocale = () => setLocale((prev) => (prev === 'en' ? 'zh' : 'en'));

    // ─── V2: Use climate data for the top bar color ──────────
    const overallCondition = data?.climate?.condition || 'risk-on';
    const signalBarColor =
        overallCondition === 'risk-off'
            ? 'from-red-900/30 to-transparent'
            : overallCondition === 'caution'
                ? 'from-amber-900/30 to-transparent'
                : 'from-emerald-900/20 to-transparent';

    return (
        <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300">
            {/* Top signal strip */}
            <div className={`h-1 bg-gradient-to-r ${signalBarColor}`} />

            {/* Header */}
            <header className="border-b border-slate-200 dark:border-slate-800/60 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-50 transition-colors duration-300">
                <div className="max-w-[1600px] mx-auto px-4 py-3 flex items-center justify-between">
                    {/* Left: branding */}
                    <div className="flex items-center gap-3">
                        <Activity className="w-5 h-5 text-blue-400" />
                        <div>
                            <h1 className="text-base font-bold tracking-tight">
                                {t.title}
                            </h1>
                            <p className="text-[10px] text-slate-500 tracking-wider uppercase">
                                {t.subtitle}
                            </p>
                        </div>
                    </div>

                    {/* Right: controls */}
                    <div className="flex items-center gap-3">
                        {/* Countdown */}
                        <div className="flex items-center gap-1 text-[10px] text-slate-500">
                            <Clock className="w-3 h-3" />
                            <span className="font-mono">{Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}</span>
                        </div>

                        {/* Last updated */}
                        {lastRefresh && (
                            <span className="text-[10px] text-slate-600 hidden sm:inline">
                                {t.lastUpdated}: {lastRefresh.toLocaleTimeString()}
                            </span>
                        )}

                        {/* Refresh button */}
                        <button
                            onClick={fetchData}
                            disabled={loading}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors disabled:opacity-50"
                            title={t.refresh}
                        >
                            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ${loading ? 'animate-spin' : ''}`} />
                        </button>

                        {/* Language toggle */}
                        <button
                            onClick={toggleLocale}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-xs"
                        >
                            <Globe className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                            <span className="text-slate-700 dark:text-slate-300 font-medium">
                                {locale === 'en' ? '中文' : 'EN'}
                            </span>
                        </button>

                        {/* Theme Toggle */}
                        <ThemeToggle />
                    </div>
                </div>
            </header>

            {/* Errors banner */}
            {data?.errors && data.errors.length > 0 && (
                <div className="max-w-[1600px] mx-auto px-4 pt-3">
                    <div className="rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/20 p-2 text-[10px] text-amber-600 dark:text-amber-400">
                        ⚠️ Partial errors: {data.errors.join('; ')}
                    </div>
                </div>
            )}

            {/* Main content */}
            <main className="max-w-[1600px] mx-auto px-4 py-6">
                {loading && !data ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="text-center">
                            <RefreshCw className="w-8 h-8 text-blue-500 dark:text-blue-400 animate-spin mx-auto mb-3" />
                            <p className="text-sm text-slate-500 dark:text-slate-400">{t.loading}</p>
                        </div>
                    </div>
                ) : error && !data ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="text-center">
                            <p className="text-red-500 dark:text-red-400 text-sm">{t.error}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-600 mt-1">{error}</p>
                            <button
                                onClick={fetchData}
                                className="mt-3 px-3 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                {t.refresh}
                            </button>
                        </div>
                    </div>
                ) : data ? (
                    <>
                        {/* V2: Market Climate Banner (Top) */}
                        <MarketClimateBanner
                            climate={data.climate}
                            alerts={data.activeAlerts}
                            locale={locale}
                        />

                        {/* 3-Column Panels */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Dimension A: Liquidity */}
                            <LiquidityPanel data={data.liquidity} locale={locale} />

                            {/* Dimension B: Market Structure */}
                            <MarketStructurePanel data={data.marketStructure} locale={locale} />

                            {/* Dimension C: Sentiment */}
                            <SentimentPanel data={data.sentiment} locale={locale} />
                        </div>

                        {/* V2: Defensive Assets Panel */}
                        <DefensiveAssetsPanel data={data.defensive} locale={locale} />

                        {/* Historical Trend Charts */}
                        <TrendCharts locale={locale} />
                    </>
                ) : null}
            </main>

            {/* Footer */}
            <footer className="border-t border-slate-200 dark:border-slate-800/40 mt-auto transition-colors duration-300">
                <div className="max-w-[1600px] mx-auto px-4 py-3 flex items-center justify-between">
                    <p className="text-[10px] text-slate-500 dark:text-slate-700">
                        Smart Money Dashboard V2 • Data: FRED API + Yahoo Finance
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-700">
                        {locale === 'zh' ? '灵感来源: Bridgewater 全天候策略' : 'Inspired by Bridgewater All-Weather'}
                        <span className="mx-2 opacity-50">|</span>
                        <span>{t.version}</span>
                    </p>
                </div>
            </footer>
        </div>
    );
}
