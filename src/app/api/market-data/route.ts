// ============================================================
// Smart Money Dashboard — Market Data API Route (V3)
// 四源混合架构：FinnHub + Yahoo + FRED + Twelve Data
// FinnHub: ETF 实时行情 (SPY/QQQ/IWM/HYG/TLT/RSP)
// Yahoo:   指数/期货/外汇 (VIX/VVIX/TNX/Gold/DXY/JPY)
// FRED:    宏观经济数据 (Fed BS, TGA, RRP, 10Y)
// Twelve Data: 技术指标 (RSI/EMA) — 按需调用，不在此路由
// ============================================================

import { NextResponse } from 'next/server';
import type {
    LiquidityData, MarketStructureData, SentimentData,
    DefensiveData, MarketClimate, MarketData,
    DataPoint, SignalStatus, MarketAlert,
} from '@/lib/types';

// ─── Shared Quote Interface ────────────────────────────────

interface QuoteData {
    price: number;
    change: number;    // daily % change
    prevClose: number;
}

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

// ─── FinnHub API (ETF 实时行情) ─────────────────────────────
// 负责：SPY, QQQ, IWM, HYG, TLT, RSP
// FinnHub /quote 返回: { c: current, pc: previousClose, d: change, dp: changePercent, h: high, l: low, o: open }
// 使用 Promise.all 并行请求，12 个请求 < 1 秒

async function fetchFinnHub(symbols: string[], errors: string[]): Promise<Record<string, QuoteData>> {
    const result: Record<string, QuoteData> = {};
    const apiKey = process.env.FINNHUB_API_KEY;

    if (!apiKey) {
        errors.push('FinnHub: API key not configured');
        return result;
    }

    try {
        const responses = await Promise.all(
            symbols.map(async (sym) => {
                try {
                    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(sym)}&token=${apiKey}`;
                    const res = await fetch(url, { next: { revalidate: 30 } });
                    if (!res.ok) {
                        errors.push(`FinnHub ${sym}: HTTP ${res.status}`);
                        return null;
                    }
                    const data = await res.json();
                    // FinnHub fields: c=current, pc=previousClose, dp=changePercent
                    if (data.c && data.c > 0) {
                        return {
                            sym,
                            price: data.c,
                            change: data.dp || 0,     // daily change %
                            prevClose: data.pc || 0,
                        };
                    }
                    return null;
                } catch {
                    return null;
                }
            })
        );

        for (const r of responses) {
            if (r) {
                result[r.sym] = { price: r.price, change: r.change, prevClose: r.prevClose };
            }
        }
    } catch (e) {
        errors.push(`FinnHub: ${e instanceof Error ? e.message : 'unknown error'}`);
    }

    return result;
}

// ─── Yahoo Finance Charts API (指数/期货/外汇) ─────────────
// 负责：^VIX, ^VVIX, ^TNX, GC=F, DX-Y.NYB, JPY=X
// 使用 5d/15m 策略，从 K 线数据中手动计算 Daily Change

async function fetchYahooCharts(symbols: string[], errors: string[]): Promise<Record<string, QuoteData>> {
    const result: Record<string, QuoteData> = {};
    const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

    // 并行请求所有 symbols（query1 限流或失败时自动回退 query2）
    const responses = await Promise.all(
        symbols.map(async (sym) => {
            let lastStatus = '';
            for (const host of hosts) {
                try {
                    const url = `https://${host}/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=15m`;
                    const res = await fetch(url, {
                        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
                        next: { revalidate: 30 },
                        signal: AbortSignal.timeout(6000),
                    });

                    if (!res.ok) {
                        lastStatus = `HTTP ${res.status}`;
                        continue;
                    }

                    const data = await res.json();
                    const chartResult = data.chart?.result?.[0];
                    if (!chartResult) {
                        lastStatus = 'empty result';
                        continue;
                    }

                    const meta = chartResult.meta || {};
                    const timestamps = chartResult.timestamp || [];
                    const quote = chartResult.indicators?.quote?.[0] || {};
                    const closes = quote.close || [];

                    // Filter valid data points
                    const validData: { t: number; c: number }[] = [];
                    for (let i = 0; i < timestamps.length; i++) {
                        if (closes[i] !== null && closes[i] !== undefined) {
                            validData.push({ t: timestamps[i], c: closes[i] });
                        }
                    }

                    if (validData.length === 0) {
                        lastStatus = 'no candles';
                        continue;
                    }

                    // Latest Price
                    const lastCandle = validData[validData.length - 1];
                    const price = lastCandle.c;

                    // Find Previous Close by scanning backwards for day boundary
                    const lastDate = new Date(lastCandle.t * 1000).getUTCDate();
                    let prevClose = meta.chartPreviousClose || meta.previousClose || 0;

                    for (let i = validData.length - 2; i >= 0; i--) {
                        const d = new Date(validData[i].t * 1000).getUTCDate();
                        if (d !== lastDate) {
                            prevClose = validData[i].c;
                            break;
                        }
                    }

                    const change = prevClose > 0
                        ? ((price - prevClose) / prevClose) * 100
                        : 0;

                    return { sym, price, change, prevClose };
                } catch (e) {
                    lastStatus = e instanceof Error ? e.message : 'fetch error';
                }
            }
            if (lastStatus) {
                errors.push(`Yahoo ${sym}: ${lastStatus}`);
            }
            return null;
        })
    );

    for (const r of responses) {
        if (r) {
            result[r.sym] = { price: r.price, change: r.change, prevClose: r.prevClose };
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
    // We only care if QQQ is significantly OUTPERFORMING IWM (Narrow Breadth)
    // If IWM is outperforming (Rotation), that is generally healthy.
    const gap = qqqChange - iwmChange;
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
    if (rspSpyRatioChange < -0.5) return 'red';
    if (rspSpyRatioChange < -0.2) return 'yellow';
    return 'green';
}

// ─── V2 Signal functions ───────────────────────────────────

function goldFlightSignal(goldChange: number, spyChange: number): SignalStatus {
    if (goldChange > 0.5 && spyChange < 0) return 'red';
    if (goldChange > 0.3 && spyChange < 0) return 'yellow';
    return 'green';
}

function yenFlightSignal(jpyChange: number): SignalStatus {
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

// ─── Phase 15: Helper Functions ────────────────────────────

function calculatePercentile(current: number, history: number[]): number {
    if (!history.length) return 50;
    const sorted = [...history].sort((a, b) => a - b);
    const index = sorted.findIndex(v => v >= current);
    if (index === -1) return 100; // current is highest
    return Math.round((index / sorted.length) * 100);
}

function linearRegressionSlope(values: number[]): number {
    const n = values.length;
    if (n < 2) return 0;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < n; i++) {
        sumX += i;
        sumY += values[i];
        sumXY += i * values[i];
        sumXX += i * i;
    }
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    return slope;
}

// ─── Main handler ──────────────────────────────────────────

export async function GET(request: Request) {
    const errors: string[] = [];
    const authHeader = request.headers.get('authorization');
    const isCron = Boolean(process.env.CRON_SECRET) && authHeader === `Bearer ${process.env.CRON_SECRET}`;

    // ── 1. FRED: 宏观经济数据 ──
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

    // ── 2. FinnHub: ETF 实时行情 (6 symbols) ──
    const finnHubSymbols = ['SPY', 'QQQ', 'IWM', 'HYG', 'TLT', 'RSP'];

    // ── 3. Yahoo: 指数/期货/外汇 (6 symbols) ──
    const yahooSymbols = ['^VIX', '^VVIX', '^TNX', 'GC=F', 'DX-Y.NYB', 'JPY=X'];

    // 并行获取 FinnHub + Yahoo（两组独立，互不依赖）
    let finnHubQuotes: Record<string, QuoteData> = {};
    let yahooQuotes: Record<string, QuoteData> = {};

    try {
        [finnHubQuotes, yahooQuotes] = await Promise.all([
            fetchFinnHub(finnHubSymbols, errors),
            fetchYahooCharts(yahooSymbols, errors),
        ]);
    } catch (e) {
        errors.push(`Data fetch: ${e instanceof Error ? e.message : 'unknown error'}`);
    }

    // 合并所有 quotes
    const allQuotes: Record<string, QuoteData> = { ...finnHubQuotes, ...yahooQuotes };

    const getQuote = (sym: string): QuoteData =>
        allQuotes[sym] || { price: 0, change: 0, prevClose: 0 };

    // ── Compute Net Liquidity ──
    const walclVal = latestFredValue(walcl);
    const tgaVal = latestFredValue(wtregen);
    const rrpVal = latestFredValue(rrp);

    const netLiquidityBillions = (walclVal - tgaVal) / 1000 - rrpVal;

    // WoW
    const walclPrev = walcl.length > 1 ? parseFloat(walcl[1].value) : walclVal;
    const tgaPrev = wtregen.length > 1 ? parseFloat(wtregen[1].value) : tgaVal;
    const rrpPrev = rrp.length > 1 ? parseFloat(rrp[1].value) : rrpVal;
    const netLiqPrevBillions = (walclPrev - tgaPrev) / 1000 - rrpPrev;
    const netLiqWoW = netLiquidityBillions - netLiqPrevBillions;

    // History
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

    // 10Y yield: prefer FRED, fallback to Yahoo ^TNX
    const yield10Y = dgs10.length > 0 ? latestFredValue(dgs10) : getQuote('^TNX').price;

    // ── Build Liquidity ──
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

    // ── Build Market Structure ──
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

    // ── Build Sentiment ──
    const vixQ = getQuote('^VIX');
    const vvixQ = getQuote('^VVIX');

    const sentiment: SentimentData = {
        vix: Math.round(vixQ.price * 100) / 100,
        vvix: Math.round(vvixQ.price * 100) / 100,
        vixSignal: vixSignal(vixQ.price),
        hedgingSignal: hedgingSignal(vvixQ.price, spyQ.change),
        spyDailyChange: Math.round(spyQ.change * 100) / 100,
    };

    // ── V2: Defensive Assets ──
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



    // ─── Phase 15: Historical Context & Signals ───
    let netLiqPct = 50;
    let hygTltPct = 50;
    let rspSpyPct = 50;
    const activeAlerts: MarketAlert[] = [];

    try {
        // Fetch 3 years of history (blocking)
        const { supabaseAdmin } = await import('@/lib/supabase-admin');
        if (supabaseAdmin) {
            const { data } = await supabaseAdmin
                .from('market_snapshots')
                .select('net_liquidity, hyg_tlt_ratio, rsp_spy_ratio, spy_price, created_at')
                .order('created_at', { ascending: false })
                .limit(800);

            if (data && data.length > 0) {
                // 1. Percentiles
                const netLiqArr = data.map(d => d.net_liquidity).filter(v => v !== null);
                const hygTltArr = data.map(d => d.hyg_tlt_ratio).filter(v => v !== null);
                const rspSpyArr = data.map(d => d.rsp_spy_ratio).filter(v => v !== null);

                netLiqPct = calculatePercentile(liquidity.netLiquidity, netLiqArr);
                hygTltPct = calculatePercentile(marketStructure.hygTltRatio, hygTltArr);
                rspSpyPct = calculatePercentile(marketStructure.rspSpyRatio, rspSpyArr);

                // ─── 2. Signal Logic based on Percentiles ───

                // Liquidity Water Level
                if (netLiqPct < 15) liquidity.netLiquiditySignal = 'red';
                else if (netLiqPct < 35) liquidity.netLiquiditySignal = 'yellow';
                else liquidity.netLiquiditySignal = 'green';

                // HYG/TLT (Risk Appetite)
                if (hygTltPct > 95) marketStructure.hygTltSignal = 'yellow'; // Euphoria/Overextended
                else if (hygTltPct < 5) marketStructure.hygTltSignal = 'red'; // Panic
                else marketStructure.hygTltSignal = 'green';

                // True Breadth (Percentile Override)
                if (rspSpyPct < 10) {
                    marketStructure.trueBreadthSignal = 'red';
                }

                // ─── 3. Divergence Logic (Liquidity vs SPY) ───
                // Need ~20 days of aligned data
                const lookback = 20;
                if (data.length >= lookback) {
                    const recent = data.slice(0, lookback).reverse(); // Oldest to Newest
                    const spyPrices = recent.map(d => d.spy_price);
                    const netLiqs = recent.map(d => d.net_liquidity);

                    const spySlope = linearRegressionSlope(spyPrices);
                    const nlSlope = linearRegressionSlope(netLiqs);

                    // SPY Up, NetLiq Down
                    if (spySlope > 0.5 && nlSlope < -0.5) { // Thresholds need tuning
                        activeAlerts.push({
                            id: 'divergence-netliq',
                            severity: 'red',
                            title: 'Liquidity Divergence',
                            titleZh: '净流动性顶背离',
                            message: 'SPY rising while Net Liquidity falling (20d trend)',
                            messageZh: '美股上涨但净流动性持续下降（20日趋势）',
                            durationDays: 20
                        });
                    }
                }
            }
        }
    } catch (e) {
        console.error('History/Signal error:', e);
    }

    // Update Data with Percentiles
    liquidity.netLiquidityPercentile = netLiqPct;
    marketStructure.hygTltRatioPercentile = hygTltPct;
    marketStructure.rspSpyRatioPercentile = rspSpyPct;

    // ── V2/V3: Defcon Level (Calculated AFTER all signals) ──
    const allFlags: FlagEntry[] = [
        { name: 'flagYieldStress', status: liquidity.yieldSignal },
        { name: 'flagHygDivergence', status: marketStructure.divergenceSignal },
        { name: 'flagNarrowBreadth', status: marketStructure.breadthSignal },
        { name: 'flagTrueBreadth', status: marketStructure.trueBreadthSignal },
        { name: 'flagVixElevated', status: sentiment.vixSignal },
        { name: 'flagSmartHedging', status: sentiment.hedgingSignal },
        { name: 'flagGoldFlight', status: goldFlightSig },
        { name: 'flagYenSurge', status: yenFlightSig },
        // Phase 15 New Flags
        { name: 'flagNetLiquidityStress', status: liquidity.netLiquiditySignal ?? 'green' }, // <15th %ile
        { name: 'flagCreditStress', status: marketStructure.hygTltSignal ?? 'green' },       // <5th %ile
    ];

    const climate = calculateDefconLevel(allFlags);

    // ── Build response ──
    const response: MarketData = {
        liquidity,
        marketStructure,
        sentiment,
        defensive,
        climate,
        activeAlerts,
        lastUpdated: new Date().toISOString(),
        errors,
    };

    // ── Supabase Snapshot (non-blocking) ──
    try {
        const { supabaseAdmin } = await import('@/lib/supabase-admin');
        if (supabaseAdmin) {
            // 在 Serverless 架构中最好 `await`，确保数据在响应被发出前写完数据库。
            // 否则遇到 Vercel 冻结 lambda 的情况可能会中途失败 (Dangling Promise 风险)。
            const now = new Date();
            const etTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
            const hour = etTime.getHours();
            const minute = etTime.getMinutes();
            let windowType: 'morning' | 'afternoon' | 'cron' | null = null;
            if (isCron) {
                windowType = 'cron';
            }
            else if (hour === 9 && minute <= 35) {
                windowType = 'morning';
            }
            else if ((hour === 16 && minute >= 30) || (hour === 17 && minute <= 30)) {
                windowType = 'afternoon';
            }

            if (windowType) {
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

                if (!count || count === 0) {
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
                }
            }
        }
    } catch (err) {
        console.warn('Supabase snapshot skipped:', err instanceof Error ? err.message : err);
    }

    return NextResponse.json(response, {
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' },
    });
}
