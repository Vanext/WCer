// ============================================================
// Smart Money Dashboard — Type Definitions (V2)
// ============================================================

/** Traffic light signal state */
export type SignalStatus = 'green' | 'yellow' | 'red';

/** A single data point for sparkline charts */
export interface DataPoint {
    date: string;
    value: number;
}

/** Dimension A: Liquidity */
// ... (existing)
export interface LiquidityData {
    netLiquidity: number;           // in billions USD
    netLiquidityWoW: number;        // week-over-week change in billions
    fedBalanceSheet: number;        // WALCL
    tga: number;                    // Treasury General Account
    reverseRepo: number;            // RRP
    yield10Y: number;               // US 10-Year yield %
    yieldSignal: SignalStatus;      // red if > 4.5, yellow if > 4.2
    netLiquidityHistory: DataPoint[];
    netLiquidityPercentile?: number; // 0-100, 3-year rank
    netLiquiditySignal?: SignalStatus; // Phase 15: based on percentile
}

/** Dimension B: Market Structure */
export interface MarketStructureData {
    hygPrice: number;
    tltPrice: number;
    spyPrice: number;
    spyChange: number;              // daily % change
    hygChange: number;              // daily % change
    hygTltRatio: number;
    hygTltRatioPercentile?: number; // 0-100, 3-year rank
    hygTltSignal?: SignalStatus;    // Phase 15: based on percentile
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
    rspSpyRatioPercentile?: number; // 0-100, 3-year rank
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

/** Dimension D: Defensive / Risk-Off Assets (V2) */
export interface DefensiveData {
    goldPrice: number;              // GC=F Gold Futures
    goldChange: number;             // daily % change
    dxyPrice: number;               // DX-Y.NYB Dollar Index
    dxyChange: number;              // daily % change
    usdJpy: number;                 // JPY=X USD/JPY rate
    jpyChange: number;              // daily % change (negative = yen strengthening)
    goldFlightSignal: SignalStatus; // gold up + SPY down = red
    yenFlightSignal: SignalStatus;  // yen surge > 1% = red
}

/** Market Climate Summary (V2) — Defcon Level */
export interface MarketClimate {
    defconLevel: 1 | 2 | 3 | 4 | 5;   // 1=safe, 5=danger
    condition: 'risk-on' | 'caution' | 'risk-off';
    redFlagCount: number;
    yellowFlagCount: number;
    totalFlags: number;
    advice: string;                 // localized action text
    adviceZh: string;               // Chinese action text
    activeFlags: string[];          // list of triggered flag names
}

/** New Alert Logic (Phase 15) */
export interface MarketAlert {
    id: string;
    severity: SignalStatus; // yellow | red
    title: string;
    titleZh: string;
    message: string;
    messageZh: string;
    startDate?: string;     // ISO date
    durationDays?: number;
}


/** Unified API response */
export interface MarketData {
    liquidity: LiquidityData;
    marketStructure: MarketStructureData;
    sentiment: SentimentData;
    defensive: DefensiveData;       // V2
    climate: MarketClimate;         // V2
    activeAlerts: MarketAlert[];    // Phase 15: Specific Divergence Alerts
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
