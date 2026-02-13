// ============================================================
// Smart Money Dashboard — Type Definitions
// ============================================================

/** Traffic light signal state */
export type SignalStatus = 'green' | 'yellow' | 'red';

/** A single data point for sparkline charts */
export interface DataPoint {
    date: string;
    value: number;
}

/** Dimension A: Liquidity */
export interface LiquidityData {
    netLiquidity: number;           // in billions USD
    netLiquidityWoW: number;        // week-over-week change in billions
    fedBalanceSheet: number;        // WALCL
    tga: number;                    // Treasury General Account
    reverseRepo: number;            // RRP
    yield10Y: number;               // US 10-Year yield %
    yieldSignal: SignalStatus;      // red if > 4.5, yellow if > 4.2
    netLiquidityHistory: DataPoint[];
}

/** Dimension B: Market Structure */
export interface MarketStructureData {
    hygPrice: number;
    tltPrice: number;
    spyPrice: number;
    spyChange: number;              // daily % change
    hygChange: number;              // daily % change
    hygTltRatio: number;
    divergenceSignal: SignalStatus; // HYG falling + SPY rising = red
    qqqPrice: number;
    iwmPrice: number;
    qqqChange: number;
    iwmChange: number;
    breadthSignal: SignalStatus;    // QQQ >> IWM = yellow (narrow breadth)
    // True Breadth (A/D proxy): RSP/SPY
    rspPrice: number;
    rspSpyRatio: number;
    rspSpyRatioChange: number;     // ratio change vs previous
    trueBreadthSignal: SignalStatus;
}

/** Dimension C: Sentiment & Volatility */
export interface SentimentData {
    vix: number;
    vvix: number;
    vixSignal: SignalStatus;
    hedgingSignal: SignalStatus;    // VVIX > 110 + SPY green = red
    spyDailyChange: number;
}

/** Unified API response */
export interface MarketData {
    liquidity: LiquidityData;
    marketStructure: MarketStructureData;
    sentiment: SentimentData;
    lastUpdated: string;            // ISO timestamp
    errors: string[];               // any partial fetch errors
}

/** Locale key for bilingual support */
export type Locale = 'en' | 'zh';

/** Historical snapshot for Supabase */
export interface MarketSnapshot {
    id?: string;
    created_at: string;
    net_liquidity: number;
    yield_10y: number;
    vix: number;
    vvix: number;
    spy_price: number;
    hyg_tlt_ratio: number;
    rsp_spy_ratio: number;
    raw_data: MarketData;
}
