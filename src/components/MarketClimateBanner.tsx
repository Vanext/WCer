'use client';

import React from 'react';
import { Shield, AlertTriangle, TrendingDown, CheckCircle2 } from 'lucide-react';
import type { MarketClimate, MarketAlert, Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';

interface Props {
    climate: MarketClimate;
    alerts?: MarketAlert[];
    locale: Locale;
}

export default function MarketClimateBanner({ climate, alerts, locale }: Props) {
    const t = dict[locale];

    // Defcon visual config
    const defconConfig = {
        1: {
            color: 'text-emerald-500',
            bg: 'bg-emerald-50 dark:bg-emerald-950/30',
            border: 'border-emerald-200 dark:border-emerald-800/50',
            glow: 'shadow-emerald-500/10',
            icon: CheckCircle2,
            label: t.riskOn,
        },
        2: {
            color: 'text-emerald-400',
            bg: 'bg-emerald-50/80 dark:bg-emerald-950/20',
            border: 'border-emerald-200/80 dark:border-emerald-800/40',
            glow: 'shadow-emerald-400/10',
            icon: CheckCircle2,
            label: t.riskOn,
        },
        3: {
            color: 'text-amber-500',
            bg: 'bg-amber-50 dark:bg-amber-950/30',
            border: 'border-amber-200 dark:border-amber-800/50',
            glow: 'shadow-amber-500/10',
            icon: AlertTriangle,
            label: t.caution,
        },
        4: {
            color: 'text-red-500',
            bg: 'bg-red-50 dark:bg-red-950/30',
            border: 'border-red-200 dark:border-red-800/50',
            glow: 'shadow-red-500/10',
            icon: TrendingDown,
            label: t.riskOff,
        },
        5: {
            color: 'text-red-600',
            bg: 'bg-red-50 dark:bg-red-950/40',
            border: 'border-red-300 dark:border-red-700/60',
            glow: 'shadow-red-600/20',
            icon: TrendingDown,
            label: t.riskOff,
        },
    };

    const cfg = defconConfig[climate.defconLevel];
    const StatusIcon = cfg.icon;
    const advice = locale === 'zh' ? climate.adviceZh : climate.advice;

    // Traffic light dots
    const trafficLight = (
        <div className="flex gap-1.5 items-center">
            <div className={`w-3 h-3 rounded-full transition-all duration-500 ${climate.condition === 'risk-on'
                ? 'bg-emerald-500 shadow-lg shadow-emerald-500/50 animate-signal-pulse'
                : 'bg-emerald-500/20 dark:bg-emerald-500/10'
                }`} />
            <div className={`w-3 h-3 rounded-full transition-all duration-500 ${climate.condition === 'caution'
                ? 'bg-amber-500 shadow-lg shadow-amber-500/50 animate-signal-pulse'
                : 'bg-amber-500/20 dark:bg-amber-500/10'
                }`} />
            <div className={`w-3 h-3 rounded-full transition-all duration-500 ${climate.condition === 'risk-off'
                ? 'bg-red-500 shadow-lg shadow-red-500/50 animate-signal-pulse'
                : 'bg-red-500/20 dark:bg-red-500/10'
                }`} />
        </div>
    );

    // Translate flag names
    const flagLabels = climate.activeFlags.map(f => {
        const key = f as keyof typeof t;
        return (t[key] as string) || f;
    });

    return (
        <div className={`rounded-xl border ${cfg.border} ${cfg.bg} p-4 mb-6 shadow-sm ${cfg.glow} transition-all duration-500`}>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                {/* Left: Defcon level + traffic light */}
                <div className="flex items-center gap-4">
                    {/* Shield icon */}
                    <div className="relative">
                        <Shield className={`w-10 h-10 ${cfg.color} transition-colors duration-500`} />
                        <span className={`absolute inset-0 flex items-center justify-center text-xs font-bold ${cfg.color}`}>
                            {climate.defconLevel}
                        </span>
                    </div>

                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            {trafficLight}
                            <StatusIcon className={`w-4 h-4 ${cfg.color}`} />
                            <span className={`text-sm font-semibold ${cfg.color}`}>
                                {cfg.label}
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {advice}
                        </p>
                    </div>
                </div>

                {/* Right: Flag counter + list */}
                <div className="flex flex-col items-end gap-1">
                    {/* Flag counter */}
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t.flagsActive}
                        </span>
                        <span className={`text-sm font-mono font-bold ${cfg.color}`}>
                            {climate.redFlagCount + climate.yellowFlagCount}/{climate.totalFlags}
                        </span>
                    </div>

                    {/* Active flag pills */}
                    {flagLabels.length > 0 && (
                        <div className="flex flex-wrap gap-1 justify-end">
                            {flagLabels.map((label, i) => {
                                const isRed = i < climate.redFlagCount;
                                return (
                                    <span
                                        key={label}
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${isRed
                                            ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                                            : 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
                                            }`}
                                    >
                                        {label}
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>


            {/* Phase 15: Active Alerts Section */}
            {
                alerts && alerts.length > 0 && (
                    <div className="mt-4 space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                        {alerts.map(alert => (
                            <div key={alert.id} className={`rounded-lg p-3 flex items-start gap-3 ${alert.severity === 'red'
                                ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                                : 'bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800'
                                }`}>
                                <AlertTriangle className={`w-5 h-5 shrink-0 ${alert.severity === 'red' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                                    }`} />
                                <div>
                                    <h4 className={`text-sm font-bold ${alert.severity === 'red' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'
                                        }`}>
                                        {locale === 'zh' ? alert.titleZh : alert.title}
                                    </h4>
                                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                        {locale === 'zh' ? alert.messageZh : alert.message}
                                        {alert.durationDays && (
                                            <span className="opacity-75 block mt-0.5">
                                                ({locale === 'zh' ? `已持续 ${alert.durationDays} 天` : `Active for ${alert.durationDays} days`})
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            }
        </div >
    );
}
