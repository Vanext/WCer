// ============================================================
// Smart Money Dashboard — Market History API Route
// Primary: Supabase historical snapshots
// Fallback: Live FRED + Yahoo Finance daily history when Supabase is paused/offline
// ============================================================

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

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

interface FredObs {
    date: string;
    value: string;
}

const FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations';
const SUPABASE_TIMEOUT_MS = 5000;

function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);
        Promise.resolve(promise).then(
            (val) => {
                clearTimeout(timer);
                resolve(val);
            },
            (err) => {
                clearTimeout(timer);
                reject(err);
            }
        );
    });
}

function yahooRangeForDays(days: number): string {
    if (days <= 90) return '3mo';
    if (days <= 180) return '6mo';
    if (days <= 360) return '1y';
    return '5y';
}

async function fetchYahooDaily(symbol: string, range: string): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

    for (const host of hosts) {
        try {
            const url = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
            const res = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
                next: { revalidate: 300 },
                signal: AbortSignal.timeout(6000),
            });
            if (!res.ok) continue;

            const json = await res.json();
            const result = json.chart?.result?.[0];
            if (!result) continue;

            const timestamps: number[] = result.timestamp || [];
            const closes: (number | null)[] = result.indicators?.quote?.[0]?.close || [];

            for (let i = 0; i < timestamps.length; i++) {
                const close = closes[i];
                if (close !== null && close !== undefined && !Number.isNaN(close)) {
                    const day = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
                    map.set(day, close);
                }
            }
            if (map.size > 0) return map;
        } catch {
            // Try next host
        }
    }

    return map;
}

async function fetchFredDaily(seriesId: string, startDate: string): Promise<FredObs[]> {
    const key = process.env.FRED_API_KEY;
    if (!key) return [];
    try {
        const url = `${FRED_BASE}?series_id=${seriesId}&api_key=${key}&file_type=json&observation_start=${startDate}&sort_order=asc&limit=2000`;
        const res = await fetch(url, {
            next: { revalidate: 300 },
            signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) return [];
        const data = await res.json();
        return (data.observations || []).filter((o: FredObs) => o.value !== '.');
    } catch {
        return [];
    }
}

function forwardFillAt(sortedObs: { date: string; value: number }[], targetDate: string, state: { idx: number }): number | null {
    while (state.idx + 1 < sortedObs.length && sortedObs[state.idx + 1].date <= targetDate) {
        state.idx++;
    }
    if (sortedObs.length === 0 || sortedObs[0].date > targetDate) return null;
    return sortedObs[state.idx].value;
}

async function fetchLiveHistoryFallback(days: number): Promise<HistoryPoint[]> {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const sinceStr = since.toISOString().slice(0, 10);

    // Fetch slightly earlier FRED data so forward-fill starts cleanly at sinceStr
    const fredStart = new Date(since);
    fredStart.setDate(fredStart.getDate() - 30);
    const fredStartStr = fredStart.toISOString().slice(0, 10);

    const range = yahooRangeForDays(days);

    const [spy, vix, vvix, hyg, tlt, rsp, tnx, walcl, wtregen, rrp, dgs10] = await Promise.all([
        fetchYahooDaily('SPY', range),
        fetchYahooDaily('^VIX', range),
        fetchYahooDaily('^VVIX', range),
        fetchYahooDaily('HYG', range),
        fetchYahooDaily('TLT', range),
        fetchYahooDaily('RSP', range),
        fetchYahooDaily('^TNX', range),
        fetchFredDaily('WALCL', fredStartStr),
        fetchFredDaily('WTREGEN', fredStartStr),
        fetchFredDaily('RRPONTSYD', fredStartStr),
        fetchFredDaily('DGS10', fredStartStr),
    ]);

    const parseObs = (obs: FredObs[]) =>
        obs
            .map((o) => ({ date: o.date, value: parseFloat(o.value) }))
            .filter((o) => !Number.isNaN(o.value))
            .sort((a, b) => a.date.localeCompare(b.date));

    const walclObs = parseObs(walcl);
    const tgaObs = parseObs(wtregen);
    const rrpObs = parseObs(rrp);
    const dgs10Obs = parseObs(dgs10);

    // Build unified sorted date axis from available series
    const dateSet = new Set<string>();
    for (const m of [spy, vix, vvix, hyg, tlt, rsp, tnx]) {
        for (const d of m.keys()) {
            if (d >= sinceStr) dateSet.add(d);
        }
    }
    for (const o of [...walclObs, ...dgs10Obs]) {
        if (o.date >= sinceStr) dateSet.add(o.date);
    }

    const dates = Array.from(dateSet).sort();
    if (dates.length === 0) return [];

    const walclState = { idx: 0 };
    const tgaState = { idx: 0 };
    const rrpState = { idx: 0 };
    const dgs10State = { idx: 0 };

    return dates.map((day) => {
        const w = forwardFillAt(walclObs, day, walclState);
        const t = forwardFillAt(tgaObs, day, tgaState);
        const r = forwardFillAt(rrpObs, day, rrpState);
        const netLiq = w !== null && t !== null && r !== null ? (w - t) / 1000 - r : null;

        const yieldFromFred = forwardFillAt(dgs10Obs, day, dgs10State);
        const yieldFromYahoo = tnx.get(day) ?? null;

        const spyPrice = spy.get(day) ?? null;
        const hygPrice = hyg.get(day) ?? null;
        const tltPrice = tlt.get(day) ?? null;
        const rspPrice = rsp.get(day) ?? null;

        return {
            created_at: `${day}T21:00:00.000Z`,
            net_liquidity: netLiq !== null ? Math.round(netLiq * 100) / 100 : null,
            yield_10y: yieldFromFred ?? yieldFromYahoo,
            vix: vix.get(day) ?? null,
            vvix: vvix.get(day) ?? null,
            spy_price: spyPrice,
            hyg_tlt_ratio:
                hygPrice !== null && tltPrice !== null && tltPrice > 0
                    ? Math.round((hygPrice / tltPrice) * 10000) / 10000
                    : null,
            rsp_spy_ratio:
                rspPrice !== null && spyPrice !== null && spyPrice > 0
                    ? Math.round((rspPrice / spyPrice) * 10000) / 10000
                    : null,
        };
    });
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const parsedDays = parseInt(searchParams.get('days') || '30', 10);
    const days = Math.max(1, Math.min(Number.isNaN(parsedDays) ? 30 : parsedDays, 1200));
    const since = new Date();
    since.setDate(since.getDate() - days);

    let fallbackReason: string | null = null;

    if (supabaseAdmin) {
        try {
            const { data, error } = await withTimeout(
                supabaseAdmin
                    .from('market_snapshots')
                    .select('created_at, net_liquidity, yield_10y, vix, vvix, spy_price, hyg_tlt_ratio, rsp_spy_ratio')
                    .gte('created_at', since.toISOString())
                    .order('created_at', { ascending: true })
                    .limit(2000),
                SUPABASE_TIMEOUT_MS
            );

            if (!error && data && data.length > 0) {
                return NextResponse.json(
                    { data, count: data.length, source: 'supabase' },
                    {
                        headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30' },
                    }
                );
            }
            fallbackReason = error ? error.message : 'no snapshots in Supabase';
        } catch (e) {
            fallbackReason = e instanceof Error ? e.message : 'Supabase unavailable';
        }
    } else {
        fallbackReason = 'Supabase not configured';
    }

    // Automatic fallback to live FRED + Yahoo daily history
    try {
        const fallbackData = await fetchLiveHistoryFallback(days);
        return NextResponse.json(
            {
                data: fallbackData,
                count: fallbackData.length,
                source: 'live-fallback',
                notice: fallbackReason,
            },
            {
                headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' },
            }
        );
    } catch (e) {
        return NextResponse.json(
            {
                error: e instanceof Error ? e.message : fallbackReason || 'Unknown error',
                data: [],
                count: 0,
                source: 'live-fallback',
            },
            { status: 200 }
        );
    }
}
