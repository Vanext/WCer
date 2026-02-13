
import dotenv from 'dotenv';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import yahooFinance from 'yahoo-finance2';

// Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const fredApiKey = process.env.FRED_API_KEY;

if (!supabaseUrl || !supabaseKey || !fredApiKey) {
    console.error('Missing env vars. Ensure .env.local has SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, FRED_API_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false }
});

const START_DATE = '2023-01-01';

interface FredObs {
    date: string;
    value: string;
}

async function fetchFredSeries(seriesId: string): Promise<FredObs[]> {
    const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${seriesId}&api_key=${fredApiKey}&file_type=json&observation_start=${START_DATE}&sort_order=asc`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`FRED ${seriesId}: ${res.status}`);
    const data = await res.json();
    return (data.observations || []).filter((o: FredObs) => o.value !== '.');
}

// Helper for Yahoo Raw Fetch
async function fetchYahooHistory(symbol: string) {
    // Yahoo Chart API (v8)
    // range=2y (approx from 2023), interval=1d
    // or period1=epoch
    const period1 = Math.floor(new Date(START_DATE).getTime() / 1000);
    const period2 = Math.floor(Date.now() / 1000);

    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${period1}&period2=${period2}&interval=1d`;

    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)' }
        });

        if (!res.ok) {
            console.warn(`Yahoo fetch failed for ${symbol}: ${res.status}`);
            return [];
        }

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
        }).filter((item: any) => item !== null);

    } catch (e) {
        console.error(`Yahoo error for ${symbol}:`, e);
        return [];
    }
}

function findValueOnDate(obs: FredObs[], date: string): number | null {
    // Find exact or previous valid
    // Since FRED data is sorted asc, we can find the last observation <= date
    // Simple approach: find exact match, or use last known value (forward fill)
    // Here we use exact match for daily series, or forward fill if needed.
    // For simplicity, let's map by date first.
    return null;
}

async function main() {
    console.log('🚀 Starting backfill...');

    // 1. Fetch FRED Data
    console.log('Fetching FRED data...');
    const [walcl, wtregen, rrp, dgs10] = await Promise.all([
        fetchFredSeries('WALCL'),
        fetchFredSeries('WTREGEN'),
        fetchFredSeries('RRPONTSYD'),
        fetchFredSeries('DGS10')
    ]);

    // Map FRED data: Date -> Value
    const fredMap = new Map<string, { walcl?: number, wtregen?: number, rrp?: number, dgs10?: number }>();

    // Helper to fill map
    const processSeries = (series: FredObs[], key: 'walcl' | 'wtregen' | 'rrp' | 'dgs10') => {
        let lastVal = 0;
        // Optimization: Create a daily timeline? 
        // Better: store exact dates. We will forward-fill when generating the timeline.
        series.forEach(o => {
            const val = parseFloat(o.value);
            if (!isNaN(val)) {
                const d = o.date;
                const existing = fredMap.get(d) || {};
                existing[key] = val;
                fredMap.set(d, existing);
            }
        });
    };

    processSeries(walcl, 'walcl');
    processSeries(wtregen, 'wtregen');
    processSeries(rrp, 'rrp');
    processSeries(dgs10, 'dgs10');

    // 2. Fetch Yahoo Data
    console.log('Fetching Yahoo data...');
    const symbols = ['SPY', 'QQQ', 'IWM', 'HYG', 'TLT', 'RSP', '^VIX', '^VVIX'];
    const yahooMap = new Map<string, Record<string, number>>();

    for (const sym of symbols) {
        const history = await fetchYahooHistory(sym);
        history.forEach((h: { date: string; close: number }) => {
            const d = h.date;
            const existing = yahooMap.get(d) || {};
            existing[sym] = h.close;
            yahooMap.set(d, existing);
        });
        // small delay to avoid rate limits
        await new Promise(r => setTimeout(r, 500));
    }

    // 3. Merge and Generate Daily Snapshots
    // We iterate from START_DATE to today
    const snapshots = [];
    let current = new Date(START_DATE);
    const end = new Date();

    // Last known values for forward fill
    let lastWalcl = 0, lastWtregen = 0, lastRrp = 0, lastDgs10 = 0;

    while (current <= end) {
        // skip weekends? No, crypto/some data might be there, but market data is usually M-F. 
        // FRED 'WALCL' is weekly (Wed). We forward fill.

        const dateStr = current.toISOString().split('T')[0];

        // Update FRED last knowns
        const f = fredMap.get(dateStr);
        if (f) {
            if (f.walcl !== undefined) lastWalcl = f.walcl;
            if (f.wtregen !== undefined) lastWtregen = f.wtregen;
            if (f.rrp !== undefined) lastRrp = f.rrp;
            if (f.dgs10 !== undefined) lastDgs10 = f.dgs10;
        }

        // Check if we have Yahoo data for this day (market open)
        // If no SPY price, likely a weekend/holiday, skip snapshot?
        // Or store it anyway? 
        // Dashboard uses SPY price for many things. If SPY is missing, maybe skip.
        const y = yahooMap.get(dateStr);
        if (!y || !y['SPY']) {
            current.setDate(current.getDate() + 1);
            continue;
        }

        // Compute Net Liquidity
        // WALCL (mil) - TGA (mil) - RRP (bil * 1000) = Net Liq (mil) -> convert to Bil?
        // Dashboard logic: (walcl - tga) / 1000 - rrp (all in Billions)
        // WALCL & WTREGEN are Mill. RRP is Bill.
        const netLiquidity = (lastWalcl - lastWtregen) / 1000 - lastRrp;

        // Ratios
        const hyg = y['HYG'];
        const tlt = y['TLT'];
        const rsp = y['RSP'];
        const spy = y['SPY'];

        const hygTltRatio = (hyg && tlt) ? hyg / tlt : null;
        const rspSpyRatio = (rsp && spy) ? rsp / spy : null;

        snapshots.push({
            created_at: new Date(dateStr + 'T16:00:00Z').toISOString(), // Use 16:00 UTC as close? Or ET? 
            // Dashboard ignores specific time for daily chart usually, but `created_at` in DB is timestamptz.
            // Let's use 21:00 UTC which is roughly 16:00 ET (standard close).
            // winter: 16+5=21. summer: 16+4=20. split difference or just use 21. 
            net_liquidity: netLiquidity,
            yield_10y: lastDgs10,
            vix: y['^VIX'] || null,
            vvix: y['^VVIX'] || null,
            spy_price: spy,
            hyg_tlt_ratio: hygTltRatio,
            rsp_spy_ratio: rspSpyRatio,
            // raw_data: {} // Optional, can leave empty or null
        });

        current.setDate(current.getDate() + 1);
    }

    console.log(`Prepared ${snapshots.length} snapshots.`);

    // 4. Bulk Insert
    // Supabase limit is usually huge, but let's batch if needed. 300 rows is fine.
    const { error } = await supabase.from('market_snapshots').insert(snapshots);
    // We don't have a unique constraint on created_at in schema, so upsert might duplicate if we run twice?
    // User asked to wipe data before. But script logic in route checks for dupes.
    // Here we can just insert. If we run multiple times, we might get duplicates unless we clear first?
    // User already wiped data. So insert is fine.

    if (error) {
        console.error('Insert Error:', error);
    } else {
        console.log('✅ Backfill complete!');
    }
}

main().catch(console.error);
