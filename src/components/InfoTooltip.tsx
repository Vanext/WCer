'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';
import { glossary, type GlossaryKey } from '@/lib/glossary';

interface InfoTooltipProps {
    termKey: GlossaryKey;
    className?: string;
}

export default function InfoTooltip({ termKey, className = '' }: InfoTooltipProps) {
    const [show, setShow] = useState(false);
    const [coords, setCoords] = useState({ x: 0, y: 0, position: 'bottom' as 'bottom' | 'top' });
    const triggerRef = useRef<HTMLSpanElement>(null);
    const [mounted, setMounted] = useState(false);

    /**
     * 解决 SSR 与 Client 渲染不匹配，只在客户端执行。
     */
    useEffect(() => {
        const timeoutId = setTimeout(() => {
            setMounted(true);
        }, 0);
        return () => clearTimeout(timeoutId);
    }, []);

    const entry = glossary[termKey];
    if (!entry) return null;

    // Calculate tooltip position relative to viewport with boundary checks
    const handleMouseEnter = () => {
        if (triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const pos = spaceBelow < 200 ? 'top' : 'bottom';

            // Prevent horizontal overflow
            let x = rect.left + rect.width / 2;
            const tooltipWidth = 240; // Approx max width
            const padding = 10;

            if (x - tooltipWidth / 2 < padding) {
                x = tooltipWidth / 2 + padding;
            } else if (x + tooltipWidth / 2 > window.innerWidth - padding) {
                x = window.innerWidth - tooltipWidth / 2 - padding;
            }

            setCoords({
                x,
                y: pos === 'bottom' ? rect.bottom + 6 : rect.top - 6,
                position: pos,
            });
        }
        setShow(true);
    };

    const tooltip = show && mounted ? createPortal(
        <span
            className="fixed z-[9999] block"
            style={{
                left: `${coords.x}px`,
                top: coords.position === 'bottom' ? `${coords.y}px` : undefined,
                bottom: coords.position === 'top' ? `${window.innerHeight - coords.y}px` : undefined,
                transform: 'translateX(-50%)',
                animation: 'tooltipFade 0.12s ease-out',
            }}
        >
            <span className="block w-56 p-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl shadow-slate-200/50 dark:shadow-black/50 text-left">
                {/* Term name */}
                <span className="block text-[11px] font-semibold text-blue-500 dark:text-blue-400 mb-1 leading-tight">
                    {entry.term}
                </span>
                {/* What is it */}
                <span className="block mb-1">
                    <span className="block text-[9px] font-semibold text-slate-500 dark:text-slate-500 uppercase tracking-wider">📖 是什么</span>
                    <span className="block text-[10px] text-slate-700 dark:text-slate-300 leading-snug">{entry.zhExplain}</span>
                </span>
                {/* Signal */}
                <span className="block">
                    <span className="block text-[9px] font-semibold text-slate-500 dark:text-slate-500 uppercase tracking-wider">🎯 指向性</span>
                    <span className="block text-[10px] text-slate-700 dark:text-slate-300 leading-snug">{entry.zhSignal}</span>
                </span>
            </span>
        </span>,
        document.body
    ) : null;

    return (
        <span
            ref={triggerRef}
            className={`relative inline-flex items-center ${className}`}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={() => setShow(false)}
        >
            <Info className="w-3 h-3 text-slate-500 hover:text-blue-400 cursor-help transition-colors ml-1" />
            {tooltip}
        </span>
    );
}
