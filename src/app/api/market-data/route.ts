// ============================================================
// Smart Money Dashboard — Market Data API Route (V2)
// Fetches FRED + Yahoo Finance data, computes indicators,
// defensive assets, and Defcon-level market climate
// ============================================================

import { NextResponse } from 'next/server';
import type {
    LiquidityData, MarketStructureData, SentimentData,
    DefensiveData, MarketClimate, MarketData,
    DataPoint, SignalStatus,
} from '@/lib/types';

// ─── FRED helpers ──────────────────────────────────────────

const FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations';

interface FredObs {
    date: string;
    value: string;
}

async function fetchFredSeries(seriesId: string, limit = 12): Promise<FredObs[]> {
    const key = process.env.FRED_API_KEY;
    if (!key) return [];
    const url = `${FRED_BASE}?series_id=${seriesId}&api_key=${key}&file_type=json&sort_order=desc&limit=${limit}`;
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

async function fetchYahooQuotes(symbols: string[], errors: string[]): Promise<Record<string, YahooQuote>> {
    const result: Record<string, YahooQuote> = {};

    // Strategy 1: Yahoo v7 quote API (batch, public) — MORE RELIABLE than spark
    try {
        const symbolList = symbols.join(',');
        const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbolList)}`;
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
            next: { revalidate: 30 }, // cache briefly
        });

        if (res.ok) {
            const data = await res.json();
            const quotes = data.quoteResponse?.result || [];
            for (const q of quotes) {
                const sym: string = q.symbol;
                const price = q.regularMarketPrice || 0;
                const prevClose = q.regularMarketPreviousClose || 0;
                // Calculate manually to ensure consistency and avoid stale "changePercent" field
                const change = prevClose > 0
                    ? ((price - prevClose) / prevClose) * 100
                    : (q.regularMarketChangePercent || 0);

                result[sym] = { price, change, prevClose };
            }
            if (Object.keys(result).length >= symbols.length * 0.5) return result;
        }
    } catch (e) {
        console.error('Yahoo Quote API error:', e);
        errors.push(`Yahoo Quote: ${e instanceof Error ? e.message : 'unknown'}`);
    }

    // Strategy 2: Yahoo v8 chart API (individual) -- Fallback
    for (const sym of symbols) {
        if (result[sym]) continue;
        try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`;
            const res = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
                next: { revalidate: 30 },
            });
            if (res.ok) {
                const data = await res.json();
                const chartResult = data.chart?.result?.[0];
                if (chartResult) {
                    const meta = chartResult.meta || {};
                    const closes: (number | null)[] = chartResult.indicators?.quote?.[0]?.close || [];
                    const valid = closes.filter((v): v is number => v !== null && v !== undefined);

                    // Prefer meta.regularMarketPrice (real-time) over candle close (laggy)
                    const price = meta.regularMarketPrice || (valid.length > 0 ? valid[valid.length - 1] : 0);
                    const prevMeta = meta.chartPreviousClose || meta.previousClose;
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

// ─── V2 Signal functions ───────────────────────────────────

function goldFlightSignal(goldChange: number, spyChange: number): SignalStatus {
    // Gold surging while SPY falling = flight to safety
    if (goldChange > 0.5 && spyChange < 0) return 'red';
    if (goldChange > 0.3 && spyChange < 0) return 'yellow';
    return 'green';
}

function yenFlightSignal(jpyChange: number): SignalStatus {
    // USD/JPY dropping > 1% = Yen strengthening = carry trade unwind
    // jpyChange is the % change of USD/JPY, so negative = yen strengthening
    if (jpyChange < -1) return 'red';
    if (jpyChange < -0.5) return 'yellow';
    return 'green';
}

// ─── V2 Defcon Level Calculator ────────────────────────────

interface FlagEntry {
    name: string;
    status: SignalStatus;
}

function calculateDefconLevel(flags: FlagEntry[]): MarketClimate {
    const redFlags = flags.filter(f => f.status === 'red');
    const yellowFlags = flags.filter(f => f.status === 'yellow');
    const activeFlags = [
        ...redFlags.map(f => f.name),
        ...yellowFlags.map(f => f.name),
    ];

    const redCount = redFlags.length;
    const yellowCount = yellowFlags.length;
    // Weighted score: red = 2, yellow = 1
    const score = redCount * 2 + yellowCount;

    let defconLevel: 1 | 2 | 3 | 4 | 5;
    let condition: 'risk-on' | 'caution' | 'risk-off';
    let advice: string;
    let adviceZh: string;

    if (score <= 1) {
        defconLevel = 1;
        condition = 'risk-on';
        advice = 'Normal conditions. Stay the course.';
        adviceZh = '市况正常，保持现有策略。';
    } else if (score <= 3) {
        defconLevel = 2;
        condition = 'risk-on';
        advice = 'Mostly clear. Monitor flagged signals.';
        adviceZh = '基本安全，关注已触发的信号。';
    } else if (score <= 5) {
        defconLevel = 3;
        condition = 'caution';
        advice = 'Mixed signals. Reduce leverage, tighten stops.';
        adviceZh = '信号混杂，降低杠杆，收紧止损。';
    } else if (score <= 8) {
        defconLevel = 4;
        condition = 'risk-off';
        advice = 'Elevated risk. Raise cash, consider hedges.';
        adviceZh = '风险升高，增加现金，考虑对冲。';
    } else {
        defconLevel = 5;
        condition = 'risk-off';
        advice = 'Maximum alert. Raise cash, hedge positions.';
        adviceZh = '最高警报！大幅增加现金比例，全面对冲。';
    }

    return {
        defconLevel,
        condition,
        redFlagCount: redCount,
        yellowFlagCount: yellowCount,
        totalFlags: flags.length,
        advice,
        adviceZh,
        activeFlags,
    };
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

    // -- Fetch Yahoo data (V2: added GC=F, DX-Y.NYB, JPY=X) --
    const yahooSymbols = [
        '^TNX', 'HYG', 'TLT', 'SPY', 'QQQ', 'IWM',
        '^VIX', '^VVIX', 'RSP',
        'GC=F', 'DX-Y.NYB', 'JPY=X',   // V2 defensive assets
    ];
    let quotes: Record<string, YahooQuote> = {};

    try {
        quotes = await fetchYahooQuotes(yahooSymbols, errors);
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

    // -- Build Liquidity --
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

    // -- Build Market Structure --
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

    // -- Build Sentiment --
    const vixQ = getQuote('^VIX');
    const vvixQ = getQuote('^VVIX');

    const sentiment: SentimentData = {
        vix: Math.round(vixQ.price * 100) / 100,
        vvix: Math.round(vvixQ.price * 100) / 100,
        vixSignal: vixSignal(vixQ.price),
        hedgingSignal: hedgingSignal(vvixQ.price, spyQ.change),
        spyDailyChange: Math.round(spyQ.change * 100) / 100,
    };

    // -- V2: Build Defensive Assets --
    const goldQ = getQuote('GC=F');
    const dxyQ = getQuote('DX-Y.NYB');
    const jpyQ = getQuote('JPY=X');

    const goldFlightSig = goldFlightSignal(goldQ.change, spyQ.change);
    const yenFlightSig = yenFlightSignal(jpyQ.change);

    const defensive: DefensiveData = {
        goldPrice: Math.round(goldQ.price * 100) / 100,
        goldChange: Math.round(goldQ.change * 100) / 100,
        dxyPrice: Math.round(dxyQ.price * 100) / 100,
        dxyChange: Math.round(dxyQ.change * 100) / 100,
        usdJpy: Math.round(jpyQ.price * 100) / 100,
        jpyChange: Math.round(jpyQ.change * 100) / 100,
        goldFlightSignal: goldFlightSig,
        yenFlightSignal: yenFlightSig,
    };

    // -- V2: Calculate Defcon Level --
    const allFlags: FlagEntry[] = [
        { name: 'flagYieldStress', status: liquidity.yieldSignal },
        { name: 'flagHygDivergence', status: marketStructure.divergenceSignal },
        { name: 'flagNarrowBreadth', status: marketStructure.breadthSignal },
        { name: 'flagTrueBreadth', status: marketStructure.trueBreadthSignal },
        { name: 'flagVixElevated', status: sentiment.vixSignal },
        { name: 'flagSmartHedging', status: sentiment.hedgingSignal },
        { name: 'flagGoldFlight', status: goldFlightSig },
        { name: 'flagYenSurge', status: yenFlightSig },
        { name: 'flagQqqIwmGap', status: marketStructure.breadthSignal },
    ];

    const climate = calculateDefconLevel(allFlags);

    // -- Build response --
    const response: MarketData = {
        liquidity,
        marketStructure,
        sentiment,
        defensive,
        climate,
        lastUpdated: new Date().toISOString(),
        errors,
    };

    // -- Save snapshot to Supabase (non-blocking) --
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
                    return;
                }

                // Check if we already have a snapshot for duplicate prevention
                const startOfDay = new Date(now);
                startOfDay.setHours(0, 0, 0, 0);

                const windowStart = new Date(startOfDay);
                const windowEnd = new Date(startOfDay);

                if (windowType === 'morning') {
                    windowEnd.setHours(12, 0, 0, 0);
                } else {
                    windowStart.setHours(12, 0, 0, 0);
                    windowEnd.setHours(23, 59, 59, 999);
                }

                const { count } = await supabaseAdmin
                    .from('market_snapshots')
                    .select('id', { count: 'exact', head: true })
                    .gte('created_at', windowStart.toISOString())
                    .lte('created_at', windowEnd.toISOString());

                if (count && count > 0) {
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
