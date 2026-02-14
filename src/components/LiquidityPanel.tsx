'use client';

import React from 'react';
import SignalCard from './SignalCard';
import InfoTooltip from './InfoTooltip';
import type { LiquidityData } from '@/lib/types';
import type { Locale } from '@/lib/types';
import { dict } from '@/lib/i18n';

interface Props {
    data: LiquidityData;
    locale: Locale;
}

export default function LiquidityPanel({ data, locale }: Props) {
    const t = dict[locale];

    const formatBillions = (b: number) => {
        if (Math.abs(b) >= 1000) {
            return `${(b / 1000).toFixed(2)}${t.trillion}`;
        }
        return `${b.toFixed(1)}${t.billion}`;
    };

    return (
        <div className="space-y-3">
            {/* Section header */}
            <div className="flex items-center gap-2 mb-1">
                <div className="w-1 h-5 rounded-full bg-blue-500" />
                <h2 className="text-sm font-semibold text-blue-400 tracking-wide uppercase">
                    {t.liquidityTitle}
                </h2>
            </div>

            {/* Net Liquidity — hero card */}
            <SignalCard
                title={t.netLiquidity}
                titleExtra={<InfoTooltip termKey="netLiquidity" />}
                value={formatBillions(data.netLiquidity)}
                signal={data.netLiquiditySignal || (data.netLiquidityWoW >= 0 ? 'green' : 'yellow')}
                signalLabel={
                    data.netLiquiditySignal === 'red' ? t.signalRed :
                        data.netLiquiditySignal === 'green' ? t.signalGreen :
                            (data.netLiquidityWoW >= 0 ? t.signalGreen : t.signalYellow)
                }
                percentile={data.netLiquidityPercentile}
                change={data.netLiquidityWoW}
                suffix={`${t.wow}`}
                sparklineData={data.netLiquidityHistory}
            />

            {/* Breakdown: Fed BS, TGA, RRP */}
            <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center">
                        {t.fedBs}<InfoTooltip termKey="fedBalanceSheet" />
                    </span>
                    <p className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ${(data.fedBalanceSheet / 1000).toFixed(2)}T
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center">
                        {t.tga}<InfoTooltip termKey="tga" />
                    </span>
                    <p className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ${data.tga.toFixed(0)}B
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center">
                        {t.rrp}<InfoTooltip termKey="rrp" />
                    </span>
                    <p className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ${data.reverseRepo.toFixed(0)}B
                    </p>
                </div>
            </div>

            {/* 10Y Yield */}
            <SignalCard
                title={t.yield10y}
                titleExtra={<InfoTooltip termKey="yield10Y" />}
                value={`${data.yield10Y.toFixed(2)}%`}
                signal={data.yieldSignal}
                signalLabel={
                    data.yieldSignal === 'red'
                        ? t.signalRed
                        : data.yieldSignal === 'yellow'
                            ? t.yieldWarning
                            : t.signalGreen
                }
                subtitle={data.yieldSignal !== 'green' ? `> 4.2% → ${t.yieldWarning}` : undefined}
            />
        </div>
    );
}
