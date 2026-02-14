'use client';

import React, { type ReactNode } from 'react';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';
import type { SignalStatus, DataPoint } from '@/lib/types';

// ─── Signal dot colors ─────────────────────────────────────

const signalColors: Record<SignalStatus, string> = {
    green: '#22c55e',
    yellow: '#f59e0b',
    red: '#ef4444',
};

const signalGlow: Record<SignalStatus, string> = {
    green: '0 0 8px #22c55e80',
    yellow: '0 0 8px #f59e0b80',
    red: '0 0 12px #ef444480',
};

// ─── Props ─────────────────────────────────────────────────

interface SignalCardProps {
    title?: string;
    titleExtra?: ReactNode;   // for InfoTooltip icon
    value?: string | number;
    label?: string;           // alias for title (used in DefensiveAssetsPanel)
    subtitle?: string;
    signal: SignalStatus;
    signalLabel?: string;
    sparklineData?: DataPoint[];
    prefix?: string;
    suffix?: string;
    change?: number;          // if provided, show +/- badge
    className?: string;
    percentile?: number;      // Phase 15: 0-100
    compact?: boolean;        // V2: render just the signal dot
    locale?: string;          // V2: for compact mode (unused, exists for compatibility)
}

// ─── Component ─────────────────────────────────────────────

export default function SignalCard({
    title,
    titleExtra,
    value,
    label,
    subtitle,
    signal,
    signalLabel,
    sparklineData,
    prefix = '',
    suffix = '',
    change,
    percentile,
    className = '',
    compact = false,
}: SignalCardProps) {
    const color = signalColors[signal];
    const displayTitle = title || label || '';
    const displayValue = value ?? '';

    // Compact mode: just show the signal dot
    if (compact) {
        return (
            <div
                className="w-2.5 h-2.5 rounded-full animate-pulse"
                style={{
                    backgroundColor: color,
                    boxShadow: signalGlow[signal],
                }}
            />
        );
    }

    return (
        <div
            className={`relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 backdrop-blur-sm p-4 transition-all duration-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/90 ${className}`}
        >
            {/* Top row: title + signal dot */}
            <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-slate-400 flex items-center">
                    {displayTitle}{titleExtra}
                </span>
                <div className="flex items-center gap-2">
                    {percentile !== undefined && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {percentile}th %ile
                        </span>
                    )}
                    {signalLabel && (
                        <span
                            className="text-[10px] font-semibold uppercase tracking-wide"
                            style={{ color }}
                        >
                            {signalLabel}
                        </span>
                    )}
                    <div
                        className="w-2.5 h-2.5 rounded-full animate-pulse"
                        style={{
                            backgroundColor: color,
                            boxShadow: signalGlow[signal],
                        }}
                    />
                </div>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
                {prefix && <span className="text-sm text-slate-500 dark:text-slate-500">{prefix}</span>}
                <span
                    className="text-2xl font-bold tracking-tight"
                    style={{
                        fontFamily: '"JetBrains Mono", "SF Mono", "Fira Code", monospace',
                        color: 'var(--foreground)',
                    }}
                >
                    {displayValue}
                </span>
                {suffix && <span className="text-sm text-slate-500">{suffix}</span>}

                {/* Change badge */}
                {change !== undefined && (
                    <span
                        className="ml-2 text-xs font-semibold px-1.5 py-0.5 rounded"
                        style={{
                            color: change >= 0 ? '#22c55e' : '#ef4444',
                            backgroundColor: change >= 0 ? '#22c55e15' : '#ef444415',
                        }}
                    >
                        {change >= 0 ? '+' : ''}
                        {change.toFixed(2)}
                    </span>
                )}
            </div>

            {/* Subtitle */}
            {subtitle && (
                <p className="text-[11px] text-slate-500 mt-1">{subtitle}</p>
            )}

            {/* Mini sparkline */}
            {sparklineData && sparklineData.length > 1 && (
                <div className="mt-3 h-12 -mx-1">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={sparklineData}>
                            <defs>
                                <linearGradient id={`grad-${signal}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <YAxis domain={['dataMin', 'dataMax']} hide />
                            <Area
                                type="monotone"
                                dataKey="value"
                                stroke={color}
                                strokeWidth={1.5}
                                fill={`url(#grad-${signal})`}
                                dot={false}
                                isAnimationActive={false}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
        </div>
    );
}
