'use client';

import React from 'react';
import { Shield, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import type { DefensiveData, Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';
import SignalCard from './SignalCard';

interface Props {
    data: DefensiveData;
    locale: Locale;
}

export default function DefensiveAssetsPanel({ data, locale }: Props) {
    const t = dict[locale];

    const formatChange = (val: number) => {
        const sign = val >= 0 ? '+' : '';
        return `${sign}${val.toFixed(2)}%`;
    };

    const changeColor = (val: number) =>
        val >= 0 ? 'text-emerald-500' : 'text-red-500';

    // For defensive assets, RISING = risk-off signal (green highlight = fear)
    const goldSurging = data.goldChange > 0.5;
    const yenSurging = data.jpyChange < -0.5; // USD/JPY falling = yen strengthening

    return (
        <div className="mt-6">
            {/* Section header */}
            <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-5 rounded-full bg-amber-500" />
                <Shield className="w-4 h-4 text-amber-500" />
                <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    {t.defensiveTitle}
                </h2>
            </div>

            {/* Cards grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Gold */}
                <div className={`rounded-xl border p-4 transition-all duration-300 ${goldSurging
                        ? 'border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 shadow-md shadow-amber-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                    }`}>
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
                            {t.gold}
                        </span>
                        <SignalCard
                            label=""
                            value=""
                            signal={data.goldFlightSignal}
                            locale={locale}
                            compact
                        />
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100" style={{ color: 'var(--foreground)' }}>
                            ${data.goldPrice.toLocaleString()}
                        </span>
                        <span className={`text-sm font-mono font-medium ${changeColor(data.goldChange)}`}>
                            {formatChange(data.goldChange)}
                        </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {t.goldDesc}
                    </p>
                    {goldSurging && (
                        <div className="flex items-center gap-1 mt-2 text-[10px] text-amber-600 dark:text-amber-400">
                            <TrendingUp className="w-3 h-3" />
                            <span className="font-medium">Flight to Safety</span>
                        </div>
                    )}
                </div>

                {/* DXY */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
                            {t.dxy}
                        </span>
                        <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-mono font-bold" style={{ color: 'var(--foreground)' }}>
                            {data.dxyPrice.toFixed(2)}
                        </span>
                        <span className={`text-sm font-mono font-medium ${changeColor(data.dxyChange)}`}>
                            {formatChange(data.dxyChange)}
                        </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {t.dxyDesc}
                    </p>
                </div>

                {/* USD/JPY */}
                <div className={`rounded-xl border p-4 transition-all duration-300 ${yenSurging
                        ? 'border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-950/30 shadow-md shadow-red-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                    }`}>
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
                            {t.usdJpy}
                        </span>
                        <SignalCard
                            label=""
                            value=""
                            signal={data.yenFlightSignal}
                            locale={locale}
                            compact
                        />
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-mono font-bold" style={{ color: 'var(--foreground)' }}>
                            ¥{data.usdJpy.toFixed(2)}
                        </span>
                        <span className={`text-sm font-mono font-medium ${changeColor(data.jpyChange)}`}>
                            {formatChange(data.jpyChange)}
                        </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {t.usdJpyDesc}
                    </p>
                    {yenSurging && (
                        <div className="flex items-center gap-1 mt-2 text-[10px] text-red-600 dark:text-red-400">
                            <TrendingDown className="w-3 h-3" />
                            <span className="font-medium">Carry Trade Unwind</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
