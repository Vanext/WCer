
import dotenv from 'dotenv';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

// Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const fredApiKey = process.env.FRED_API_KEY;
const twelveDataKey = process.env.TWELVEDATA_API_KEY;

if (!supabaseUrl || !supabaseKey || !fredApiKey || !twelveDataKey) {
    console.error('Missing env vars. Ensure .env.local has SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, FRED_API_KEY, TWELVEDATA_API_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false }
});

const START_DATE = new Date();
START_DATE.setFullYear(START_DATE.getFullYear() - 3); // 3 years ago
const START_DATE_STR = START_DATE.toISOString().split('T')[0];

console.log(`📅 Backfill Start Date: ${START_DATE_STR}`);

// ─── FRED Logic ───
interface FredObs { date: string; value: string; }

async function fetchFredSeries(seriesId: string): Promise<FredObs[]> {
    const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${seriesId}&api_key=${fredApiKey}&file_type=json&observation_start=${START_DATE_STR}&sort_order=asc`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`FRED ${seriesId}: ${res.status}`);
    const data = await res.json();
    return (data.observations || []).filter((o: FredObs) => o.value !== '.');
}

// ─── Twelve Data Logic (Daily Candles) ───
interface TwelveDataValue { datetime: string; close: string; }

async function fetchTwelveData(symbol: string): Promise<{ date: string; close: number }[]> {
    // outputsize=800 covers > 3 years of trading days (approx 252*3=756)
    const url = `https://api.twelvedata.com/time_series?symbol=${symbol}&interval=1day&outputsize=800&apikey=${twelveDataKey}&order=ASC`;
    const res = await fetch(url);
    if (!res.ok) {
        console.error(`Twelve Data ${symbol} failed: ${res.status}`);
        return [];
    }
    const data = await res.json();
    if (data.status === 'error') {
        console.error(`Twelve Data error for ${symbol}:`, data.message);
        return [];
    }

    // Twelve Data returns { meta: ..., values: [...] }
    const values = data.values || [];
    return values.map((v: TwelveDataValue) => ({
        date: v.datetime, // YYYY-MM-DD
        close: parseFloat(v.close)
    })).filter((v: { date: string, close: number }) => !isNaN(v.close));
}

// ─── Yahoo Logic (Charts 3y) ───
async function fetchYahooHistory(symbol: string): Promise<{ date: string; close: number }[]> {
    const period1 = Math.floor(START_DATE.getTime() / 1000);
    const period2 = Math.floor(Date.now() / 1000);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${period1}&period2=${period2}&interval=1d`;

    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        if (!res.ok) return [];
        const json = await res.json();
        const result = json.chart?.result?.[0];
        if (!result) return [];

        const timestamps = result.timestamp || [];
        const closes = result.indicators?.quote?.[0]?.close || [];

        return timestamps.map((t: number, i: number) => {
            if (!closes[i]) return null;
            return {
                date: new Date(t * 1000).toISOString().split('T')[0],
                close: closes[i]
            };
        }).filter((item: { date: string, close: number } | null) => item !== null);
    } catch (e) {
        console.error(`Yahoo error for ${symbol}:`, e);
        return [];
    }
}

async function main() {
    console.log('🚀 Starting 3-Year Backfill...');

    // 1. Fetch FRED
    console.log('📡 Fetching FRED data...');
    const [walcl, wtregen, rrp, dgs10] = await Promise.all([
        fetchFredSeries('WALCL'),
        fetchFredSeries('WTREGEN'),
        fetchFredSeries('RRPONTSYD'),
        fetchFredSeries('DGS10')
    ]);

    // Map FRED: Date -> Values
    const fredMap = new Map<string, Record<string, number>>();
    const processFred = (series: FredObs[], key: string) => {
        series.forEach(o => {
            const d = o.date;
            const val = parseFloat(o.value);
            if (!isNaN(val)) {
                const existing = fredMap.get(d) || {};
                existing[key] = val;
                fredMap.set(d, existing);
            }
        });
    };
    processFred(walcl, 'walcl');
    processFred(wtregen, 'wtregen');
    processFred(rrp, 'rrp');
    processFred(dgs10, 'dgs10');

    // 2. Fetch Symbols
    console.log('📡 Fetching Market Data (TwleveData + Yahoo)...');

    // Twelve Data: ETFs
    const tdSymbols = ['SPY', 'QQQ', 'IWM', 'HYG', 'TLT', 'RSP'];
    // Yahoo: Indices/Futures
    const yahooSymbols = ['^VIX', '^VVIX', '^TNX', 'GC=F', 'DX-Y.NYB', 'JPY=X'];

    const marketMap = new Map<string, Record<string, number>>();

    // Helper to merge market data
    const mergeMarket = (date: string, sym: string, price: number) => {
        const existing = marketMap.get(date) || {};
        existing[sym] = price;
        marketMap.set(date, existing);
    };

    // Parallel Fetch Twelve Data
    await Promise.all(tdSymbols.map(async sym => {
        const data = await fetchTwelveData(sym);
        console.log(`   - TwelveData ${sym}: ${data.length} records`);
        data.forEach(d => mergeMarket(d.date, sym, d.close));
    }));

    // Parallel Fetch Yahoo
    await Promise.all(yahooSymbols.map(async sym => {
        const data = await fetchYahooHistory(sym);
        console.log(`   - Yahoo ${sym}: ${data.length} records`);
        data.forEach(d => mergeMarket(d.date, sym, d.close));
    }));

    // 3. Merge & Build Snapshots
    console.log('🔄 Merging data...');
    const snapshots = [];
    const current = new Date(START_DATE);
    const end = new Date(); // Today

    // Forward-fill buffers
    const lastStruct = { walcl: 0, wtregen: 0, rrp: 0, dgs10: 0 };

    while (current <= end) {
        const dateStr = current.toISOString().split('T')[0];

        // Skip current day if it's "today" (to avoid partial data overlap with real-time fetch)
        // But backfill usually implies we want *past* data.

        // Update FRED (forward fill)
        const f = fredMap.get(dateStr);
        if (f) {
            if (f.walcl !== undefined) lastStruct.walcl = f.walcl;
            if (f.wtregen !== undefined) lastStruct.wtregen = f.wtregen;
            if (f.rrp !== undefined) lastStruct.rrp = f.rrp;
            if (f.dgs10 !== undefined) lastStruct.dgs10 = f.dgs10;
        }

        // Get Market Data
        const m = marketMap.get(dateStr);

        // Must have SPY + HYG/TLT roughly to be useful. If SPY missing, skip (weekend/holiday)
        if (!m || !m['SPY']) {
            current.setDate(current.getDate() + 1);
            continue;
        }

        // Compute Metrics
        const netLiquidity = (lastStruct.walcl - lastStruct.wtregen) / 1000 - lastStruct.rrp; // Billions

        const hyg = m['HYG'];
        const tlt = m['TLT'];
        const rsp = m['RSP'];
        const spy = m['SPY'];

        const hygTltRatio = (hyg && tlt) ? hyg / tlt : null;
        const rspSpyRatio = (rsp && spy) ? rsp / spy : null;

        snapshots.push({
            created_at: `${dateStr}T21:00:00Z`, // Approx market close UTC
            net_liquidity: netLiquidity,
            yield_10y: lastStruct.dgs10 || m['^TNX'], // Prefer FRED, fallback to Yahoo
            vix: m['^VIX'] || null,
            vvix: m['^VVIX'] || null,
            spy_price: spy,
            hyg_tlt_ratio: hygTltRatio,
            rsp_spy_ratio: rspSpyRatio,
            // Could add other raw data if schema supported, but keeping it light
            raw_data: {
                source: 'backfill-3y',
                ...m
            }
        });

        current.setDate(current.getDate() + 1);
    }

    console.log(`📦 Generated ${snapshots.length} daily snapshots.`);

    // 4. Batch Insert
    console.log('🧹 Clearing old data in range...');
    if (snapshots.length > 0) {
        const firstDate = snapshots[0].created_at;
        const lastDate = snapshots[snapshots.length - 1].created_at;
        const { error: delError } = await supabase
            .from('market_snapshots')
            .delete()
            .gte('created_at', firstDate)
            .lte('created_at', lastDate);

        if (delError) {
            console.error('❌ Delete failed:', delError.message);
            process.exit(1);
        }
    }

    const BATCH_SIZE = 100;
    for (let i = 0; i < snapshots.length; i += BATCH_SIZE) {
        const batch = snapshots.slice(i, i + BATCH_SIZE);
        const { error } = await supabase.from('market_snapshots').insert(batch);
        if (error) {
            console.error(`❌ Batch insert failed at index ${i}:`, error.message);
        } else {
            console.log(`✅ Inserted batch ${i} - ${i + batch.length}`);
        }
    }

    console.log('🎉 3-Year Backfill Completed!');
}

main().catch(console.error);
