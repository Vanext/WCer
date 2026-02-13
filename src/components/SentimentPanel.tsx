'use client';

import React from 'react';
import SignalCard from './SignalCard';
import InfoTooltip from './InfoTooltip';
import type { SentimentData, Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';

interface Props {
    data: SentimentData;
    locale: Locale;
}

export default function SentimentPanel({ data, locale }: Props) {
    const t = dict[locale];

    return (
        <div className="space-y-3">
            {/* Section header */}
            <div className="flex items-center gap-2 mb-1">
                <div className="w-1 h-5 rounded-full bg-red-500" />
                <h2 className="text-sm font-semibold text-red-400 tracking-wide uppercase">
                    {t.sentimentTitle}
                </h2>
            </div>

            {/* VIX */}
            <SignalCard
                title={t.vix}
                titleExtra={<InfoTooltip termKey="vix" />}
                value={data.vix.toFixed(2)}
                signal={data.vixSignal}
                signalLabel={
                    data.vixSignal === 'red'
                        ? t.signalRed
                        : data.vixSignal === 'yellow'
                            ? t.signalYellow
                            : t.signalGreen
                }
            />

            {/* VVIX */}
            <SignalCard
                title={t.vvix}
                titleExtra={<InfoTooltip termKey="vvix" />}
                value={data.vvix.toFixed(2)}
                signal={data.hedgingSignal}
                signalLabel={
                    data.hedgingSignal === 'red'
                        ? t.signalRed
                        : data.hedgingSignal === 'yellow'
                            ? t.signalYellow
                            : t.signalGreen
                }
            />

            {/* Smart Money Hedging alert */}
            {data.hedgingSignal === 'red' && (
                <div className="rounded-lg border border-red-200 dark:border-red-800/50 bg-red-50 dark:bg-red-950/20 p-3 flex items-center gap-2">
                    <span className="text-red-500 text-lg">🛡️</span>
                    <div>
                        <span className="text-xs font-semibold text-red-600 dark:text-red-400 flex items-center">
                            {t.hedging}<InfoTooltip termKey="hedging" />
                        </span>
                        <span className="text-[10px] text-red-500/80 block">{t.hedgingDesc}</span>
                    </div>
                </div>
            )}

            {/* SPY daily context */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center">
                    SPY Daily<InfoTooltip termKey="spy" />
                </span>
                <p
                    className="text-sm font-mono font-semibold"
                    style={{ color: data.spyDailyChange >= 0 ? '#22c55e' : '#ef4444' }}
                >
                    {data.spyDailyChange >= 0 ? '+' : ''}{data.spyDailyChange.toFixed(2)}%
                </p>
            </div>

            {/* Hedging logic explanation */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/30 p-3">
                <p className="text-[10px] text-slate-500 dark:text-slate-600 leading-relaxed">
                    {locale === 'zh'
                        ? '📋 信号逻辑：当VVIX > 110 且 SPY为正时 → 机构正在对冲，市场表面平静但暗藏风险'
                        : '📋 Signal Logic: When VVIX > 110 while SPY is positive → Institutions are hedging, calm surface but hidden risk'}
                </p>
            </div>
        </div>
    );
}
