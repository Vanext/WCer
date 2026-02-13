// ============================================================
// Smart Money Dashboard — Market Data API Route
// Fetches FRED + Yahoo Finance data, computes indicators
// ============================================================

import { NextResponse } from 'next/server';
import type {
    MarketData,
    LiquidityData,
    MarketStructureData,
    SentimentData,
    DataPoint,
    SignalStatus,
} from '@/lib/types';

// ─── FRED helpers ──────────────────────────────────────────

const FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations';

interface FredObs {
    date: string;
    value: string;
}

async function fetchFredSeries(seriesId: string, limit = 12): Promise<FredObs[]> {
    const apiKey = process.env.FRED_API_KEY;
    if (!apiKey) throw new Error('FRED_API_KEY not configured');

    const url = `${FRED_BASE}?series_id=${seriesId}&api_key=${apiKey}&file_type=json&sort_order=desc&limit=${limit}`;
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) throw new Error(`FRED ${seriesId}: ${res.status}`);

    const data = await res.json();
    return (data.observations || []).filter((o: FredObs) => o.value !== '.');
}

function latestFredValue(obs: FredObs[]): number {
    return obs.length > 0 ? parseFloat(obs[0].value) : 0;
}

// ─── Yahoo Finance via HTTP (no npm package) ───────────────

interface YahooQuote {
    price: number;
    change: number;    // daily % change
    prevClose: number;
}

async function fetchYahooQuotes(symbols: string[]): Promise<Record<string, YahooQuote>> {
    const result: Record<string, YahooQuote> = {};

    // Strategy 1: Yahoo v8 spark API (batch, public)
    try {
        const symbolList = symbols.join(',');
        const url = `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${encodeURIComponent(symbolList)}&range=5d&interval=1d`;
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
        });

        if (res.ok) {
            const data = await res.json();
            const sparkData = data.spark?.result || [];
            for (const item of sparkData) {
                const sym: string = item.symbol;
                const closes: (number | null)[] = item.response?.[0]?.indicators?.quote?.[0]?.close || [];
                const valid = closes.filter((v): v is number => v !== null && v !== undefined);
                const price = valid.length > 0 ? valid[valid.length - 1] : 0;
                const prevClose = valid.length > 1 ? valid[valid.length - 2] : price;
                const change = prevClose !== 0 ? ((price - prevClose) / prevClose) * 100 : 0;
                result[sym] = { price, change, prevClose };
            }
            if (Object.keys(result).length >= symbols.length * 0.5) return result;
        }
    } catch {
        // fallback
    }

    // Strategy 2: Yahoo v8 chart API (individual)
    for (const sym of symbols) {
        if (result[sym]) continue;
        try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`;
            const res = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
            });
            if (res.ok) {
                const data = await res.json();
                const chartResult = data.chart?.result?.[0];
                if (chartResult) {
                    const closes: (number | null)[] = chartResult.indicators?.quote?.[0]?.close || [];
                    const valid = closes.filter((v): v is number => v !== null && v !== undefined);
                    const price = valid.length > 0 ? valid[valid.length - 1] : 0;
                    const prevMeta = chartResult.meta?.chartPreviousClose || chartResult.meta?.previousClose;
                    const prevClose = prevMeta || (valid.length > 1 ? valid[valid.length - 2] : price);
                    const change = prevClose !== 0 ? ((price - prevClose) / prevClose) * 100 : 0;
                    result[sym] = { price, change, prevClose };
                }
            }
        } catch {
            // skip individual symbol
        }
    }

    return result;
}

// ─── Signal logic ──────────────────────────────────────────

function yieldSignal(yield10Y: number): SignalStatus {
    if (yield10Y > 4.5) return 'red';
    if (yield10Y > 4.2) return 'yellow';
    return 'green';
}

function divergenceSignal(hygChange: number, spyChange: number): SignalStatus {
    if (hygChange < -0.3 && spyChange > 0.3) return 'red';
    if (hygChange < 0 && spyChange > 0) return 'yellow';
    return 'green';
}

function breadthSignal(qqqChange: number, iwmChange: number): SignalStatus {
    const gap = Math.abs(qqqChange - iwmChange);
    if (gap > 2) return 'red';
    if (gap > 1) return 'yellow';
    return 'green';
}

function vixSignal(vix: number): SignalStatus {
    if (vix > 30) return 'red';
    if (vix > 20) return 'yellow';
    return 'green';
}

function hedgingSignal(vvix: number, spyChange: number): SignalStatus {
    if (vvix > 110 && spyChange > 0) return 'red';
    if (vvix > 100) return 'yellow';
    return 'green';
}

function trueBreadthSignal(rspSpyRatioChange: number): SignalStatus {
    // RSP/SPY ratio declining = narrow breadth (few stocks driving)
    if (rspSpyRatioChange < -0.5) return 'red';
    if (rspSpyRatioChange < -0.2) return 'yellow';
    return 'green';
}

// ─── Main handler ──────────────────────────────────────────

export async function GET() {
    const errors: string[] = [];

    // -- Fetch FRED data --
    let walcl: FredObs[] = [];
    let wtregen: FredObs[] = [];
    let rrp: FredObs[] = [];
    let dgs10: FredObs[] = [];

    try {
        [walcl, wtregen, rrp, dgs10] = await Promise.all([
            fetchFredSeries('WALCL', 12),
            fetchFredSeries('WTREGEN', 12),
            fetchFredSeries('RRPONTSYD', 12),
            fetchFredSeries('DGS10', 5),
        ]);
    } catch (e) {
        errors.push(`FRED: ${e instanceof Error ? e.message : 'unknown error'}`);
    }

    // -- Fetch Yahoo data --
    const yahooSymbols = ['^TNX', 'HYG', 'TLT', 'SPY', 'QQQ', 'IWM', '^VIX', '^VVIX', 'RSP'];
    let quotes: Record<string, YahooQuote> = {};

    try {
        quotes = await fetchYahooQuotes(yahooSymbols);
    } catch (e) {
        errors.push(`Yahoo: ${e instanceof Error ? e.message : 'unknown error'}`);
    }

    const getQuote = (sym: string): YahooQuote =>
        quotes[sym] || { price: 0, change: 0, prevClose: 0 };

    // -- Compute Net Liquidity --
    const walclVal = latestFredValue(walcl);        // in millions
    const tgaVal = latestFredValue(wtregen);         // in millions
    const rrpVal = latestFredValue(rrp);             // in billions (RRPONTSYD)

    // WALCL & WTREGEN are in millions, RRPONTSYD is in billions
    const netLiquidityBillions = (walclVal - tgaVal) / 1000 - rrpVal;

    // WoW: compare latest vs previous week
    const walclPrev = walcl.length > 1 ? parseFloat(walcl[1].value) : walclVal;
    const tgaPrev = wtregen.length > 1 ? parseFloat(wtregen[1].value) : tgaVal;
    const rrpPrev = rrp.length > 1 ? parseFloat(rrp[1].value) : rrpVal;
    const netLiqPrevBillions = (walclPrev - tgaPrev) / 1000 - rrpPrev;
    const netLiqWoW = netLiquidityBillions - netLiqPrevBillions;

    // Net Liquidity history
    const nlHistory: DataPoint[] = [];
    const maxLen = Math.min(walcl.length, wtregen.length, rrp.length);
    for (let i = 0; i < maxLen; i++) {
        const w = parseFloat(walcl[i].value);
        const t = parseFloat(wtregen[i].value);
        const r = parseFloat(rrp[i].value);
        if (!isNaN(w) && !isNaN(t) && !isNaN(r)) {
            nlHistory.push({ date: walcl[i].date, value: (w - t) / 1000 - r });
        }
    }
    nlHistory.reverse();

    // 10Y yield: prefer FRED, fallback to Yahoo
    const yield10Y = dgs10.length > 0 ? latestFredValue(dgs10) : getQuote('^TNX').price;

    // -- Build response --
    const liquidity: LiquidityData = {
        netLiquidity: Math.round(netLiquidityBillions * 100) / 100,
        netLiquidityWoW: Math.round(netLiqWoW * 100) / 100,
        fedBalanceSheet: Math.round(walclVal / 10) / 100,
        tga: Math.round(tgaVal / 10) / 100,
        reverseRepo: Math.round(rrpVal * 100) / 100,
        yield10Y: Math.round(yield10Y * 100) / 100,
        yieldSignal: yieldSignal(yield10Y),
        netLiquidityHistory: nlHistory,
    };

    const hygQ = getQuote('HYG');
    const tltQ = getQuote('TLT');
    const spyQ = getQuote('SPY');
    const qqqQ = getQuote('QQQ');
    const iwmQ = getQuote('IWM');

    const rspQ = getQuote('RSP');
    const rspSpyRatio = spyQ.price ? Math.round((rspQ.price / spyQ.price) * 10000) / 10000 : 0;
    const rspSpyRatioChange = Math.round((rspQ.change - spyQ.change) * 100) / 100;

    const marketStructure: MarketStructureData = {
        hygPrice: hygQ.price,
        tltPrice: tltQ.price,
        spyPrice: spyQ.price,
        spyChange: Math.round(spyQ.change * 100) / 100,
        hygChange: Math.round(hygQ.change * 100) / 100,
        hygTltRatio: tltQ.price ? Math.round((hygQ.price / tltQ.price) * 1000) / 1000 : 0,
        divergenceSignal: divergenceSignal(hygQ.change, spyQ.change),
        qqqPrice: qqqQ.price,
        iwmPrice: iwmQ.price,
        qqqChange: Math.round(qqqQ.change * 100) / 100,
        iwmChange: Math.round(iwmQ.change * 100) / 100,
        breadthSignal: breadthSignal(qqqQ.change, iwmQ.change),
        rspPrice: rspQ.price,
        rspSpyRatio,
        rspSpyRatioChange,
        trueBreadthSignal: trueBreadthSignal(rspSpyRatioChange),
    };

    const vixQ = getQuote('^VIX');
    const vvixQ = getQuote('^VVIX');

    const sentiment: SentimentData = {
        vix: Math.round(vixQ.price * 100) / 100,
        vvix: Math.round(vvixQ.price * 100) / 100,
        vixSignal: vixSignal(vixQ.price),
        hedgingSignal: hedgingSignal(vvixQ.price, spyQ.change),
        spyDailyChange: Math.round(spyQ.change * 100) / 100,
    };

    const response: MarketData = {
        liquidity,
        marketStructure,
        sentiment,
        lastUpdated: new Date().toISOString(),
        errors,
    };

    // -- Save snapshot to Supabase (non-blocking) --
    // -- Save snapshot to Supabase (non-blocking) --
    // User requirement: Keep only two points per day:
    // 1. Morning (~09:00 ET) - Pre-market
    // 2. Afternoon (16:30 ET) - Post-close
    try {
        const { supabaseAdmin } = await import('@/lib/supabase-admin');
        if (supabaseAdmin) {
            (async () => {
                // Get current time in ET
                const now = new Date();
                const etTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
                const hour = etTime.getHours();
                const minute = etTime.getMinutes();

                let windowType: 'morning' | 'afternoon' | null = null;

                // Morning window: 09:00 - 09:35 ET
                if (hour === 9 && minute <= 35) {
                    windowType = 'morning';
                }
                // Afternoon window: 16:30 - 17:30 ET
                else if ((hour === 16 && minute >= 30) || (hour === 17 && minute <= 30)) {
                    windowType = 'afternoon';
                }

                // If not in a saving window, skip
                if (!windowType) {
                    // console.log(`[Supabase] Skipping snapshot. Time ${hour}:${minute} ET is outside windows.`);
                    return;
                }

                // Check if we already have a snapshot for duplicate prevention
                const startOfDay = new Date(now);
                startOfDay.setHours(0, 0, 0, 0);

                const windowStart = new Date(startOfDay);
                const windowEnd = new Date(startOfDay);

                if (windowType === 'morning') {
                    // Check 00:00 to 12:00 for morning
                    windowEnd.setHours(12, 0, 0, 0);
                } else {
                    // Check 12:00 to 23:59 for afternoon
                    windowStart.setHours(12, 0, 0, 0);
                    windowEnd.setHours(23, 59, 59, 999);
                }

                const { count } = await supabaseAdmin
                    .from('market_snapshots')
                    .select('id', { count: 'exact', head: true })
                    .gte('created_at', windowStart.toISOString())
                    .lte('created_at', windowEnd.toISOString());

                if (count && count > 0) {
                    // console.log(`[Supabase] Skipping snapshot. ${windowType} record already exists.`);
                    return;
                }

                const { error } = await supabaseAdmin
                    .from('market_snapshots')
                    .insert({
                        net_liquidity: liquidity.netLiquidity,
                        yield_10y: liquidity.yield10Y,
                        vix: sentiment.vix,
                        vvix: sentiment.vvix,
                        spy_price: marketStructure.spyPrice,
                        hyg_tlt_ratio: marketStructure.hygTltRatio,
                        rsp_spy_ratio: marketStructure.rspSpyRatio,
                        raw_data: response,
                    });

                if (error) console.error('Supabase insert error:', error.message);
            })();
        }
    } catch {
        // Supabase not configured — skip silently
    }

    return NextResponse.json(response, {
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' },
    });
}
