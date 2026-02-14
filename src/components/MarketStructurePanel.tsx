'use client';

import React from 'react';
import SignalCard from './SignalCard';
import InfoTooltip from './InfoTooltip';
import type { MarketStructureData, Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';

interface Props {
    data: MarketStructureData;
    locale: Locale;
}

export default function MarketStructurePanel({ data, locale }: Props) {
    const t = dict[locale];

    return (
        <div className="space-y-3">
            {/* Section header */}
            <div className="flex items-center gap-2 mb-1">
                <div className="w-1 h-5 rounded-full bg-purple-500" />
                <h2 className="text-sm font-semibold text-purple-400 tracking-wide uppercase">
                    {t.structureTitle}
                </h2>
            </div>

            {/* HYG/TLT Ratio & Divergence */}
            <SignalCard
                title={t.hygTlt}
                titleExtra={<InfoTooltip termKey="hygTlt" />}
                value={data.hygTltRatio.toFixed(3)}
                signal={data.hygTltSignal || data.divergenceSignal}
                signalLabel={
                    (data.hygTltSignal || data.divergenceSignal) === 'red'
                        ? t.signalRed
                        : (data.hygTltSignal || data.divergenceSignal) === 'yellow'
                            ? t.signalYellow
                            : t.signalGreen
                }
                percentile={data.hygTltRatioPercentile}
                subtitle={data.divergenceSignal !== 'green' ? t.divergenceDesc : undefined}
            />

            {/* Price cards: HYG, TLT, SPY */}
            <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">HYG</p>
                    <p className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ${data.hygPrice.toFixed(2)}
                    </p>
                    <p
                        className="text-[10px] font-mono mt-0.5"
                        style={{ color: data.hygChange >= 0 ? '#22c55e' : '#ef4444' }}
                    >
                        {data.hygChange >= 0 ? '+' : ''}{data.hygChange.toFixed(2)}%
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">TLT</p>
                    <p className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ${data.tltPrice.toFixed(2)}
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center">
                        SPY<InfoTooltip termKey="spy" />
                    </span>
                    <p className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ${data.spyPrice.toFixed(2)}
                    </p>
                    <p
                        className="text-[10px] font-mono mt-0.5"
                        style={{ color: data.spyChange >= 0 ? '#22c55e' : '#ef4444' }}
                    >
                        {data.spyChange >= 0 ? '+' : ''}{data.spyChange.toFixed(2)}%
                    </p>
                </div>
            </div>

            {/* Divergence alert */}
            {data.divergenceSignal !== 'green' && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/20 p-3 flex items-center gap-2">
                    <span className="text-amber-500 text-lg">⚠️</span>
                    <div>
                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center">
                            {t.divergence}<InfoTooltip termKey="divergence" />
                        </span>
                        <span className="text-[10px] text-amber-600/80 dark:text-amber-500/80 block">{t.divergenceDesc}</span>
                    </div>
                </div>
            )}

            {/* Market Breadth: QQQ vs IWM */}
            <SignalCard
                title={t.breadth}
                titleExtra={<InfoTooltip termKey="breadth" />}
                value={`QQQ ${data.qqqChange >= 0 ? '+' : ''}${data.qqqChange.toFixed(2)}% / IWM ${data.iwmChange >= 0 ? '+' : ''}${data.iwmChange.toFixed(2)}%`}
                signal={data.breadthSignal}
                signalLabel={
                    data.breadthSignal === 'red'
                        ? t.signalRed
                        : data.breadthSignal === 'yellow'
                            ? t.signalYellow
                            : t.signalGreen
                }
                subtitle={t.breadthDesc}
            />

            {/* True Breadth: RSP/SPY (A/D proxy) */}
            {data.rspSpyRatio > 0 && (
                <SignalCard
                    title={t.trueBreadth}
                    titleExtra={<InfoTooltip termKey="trueBreadth" />}
                    value={data.rspSpyRatio.toFixed(4)}
                    signal={data.trueBreadthSignal}
                    signalLabel={
                        data.trueBreadthSignal === 'red'
                            ? t.signalRed
                            : data.trueBreadthSignal === 'yellow'
                                ? t.signalYellow
                                : t.signalGreen
                    }
                    change={data.rspSpyRatioChange}
                    percentile={data.rspSpyRatioPercentile}
                    subtitle={locale === 'zh' ? 'RSP/SPY比率 — 比值下降=广度收窄' : 'RSP/SPY ratio — declining = narrowing breadth'}
                />
            )}
        </div>
    );
}
