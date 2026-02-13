// ============================================================
// Smart Money Dashboard — Bilingual Dictionary (EN / 中文)
// ============================================================

export const dict = {
    en: {
        title: 'Smart Money Dashboard',
        subtitle: 'Liquidity · Structure · Sentiment',
        lastUpdated: 'Last Updated',
        refresh: 'Refresh',
        autoRefresh: 'Auto-refresh every 5 min',
        loading: 'Loading market data...',
        error: 'Failed to load data',

        // Dimension A
        liquidityTitle: 'Liquidity — The Water Level',
        netLiquidity: 'Net Liquidity',
        wow: 'WoW Change',
        fedBs: 'Fed Balance Sheet',
        tga: 'Treasury General Account',
        rrp: 'Reverse Repo',
        yield10y: 'US 10Y Yield',
        yieldWarning: 'Yield Warning',

        // Dimension B
        structureTitle: 'Market Structure — The Health',
        hygTlt: 'HYG / TLT Ratio',
        divergence: 'Divergence Risk',
        divergenceDesc: 'HYG falling while SPY rising',
        breadth: 'Market Breadth',
        breadthDesc: 'QQQ vs IWM — narrow if divergent',
        trueBreadth: 'True Breadth (RSP/SPY)',
        trueBreadthDesc: 'Equal-weight vs Cap-weight — declining = narrow breadth',

        // Dimension C
        sentimentTitle: 'Sentiment — The Fear',
        vix: 'VIX',
        vvix: 'VVIX',
        hedging: 'Smart Money Hedging',
        hedgingDesc: 'VVIX spike while market calm',

        // Signals
        signalGreen: 'Normal',
        signalYellow: 'Caution',
        signalRed: 'Alert',
        trillion: 'T',
        billion: 'B',

        // Trend Charts
        trendTitle: 'Historical Trends',
        trendSubtitle: 'Long-term indicator movements',
        range30d: '30D',
        range60d: '60D',
        range90d: '90D',
        noHistory: 'No historical data yet. Data will accumulate over time.',
    },
    zh: {
        title: '聪明钱仪表盘',
        subtitle: '流动性 · 市场结构 · 情绪',
        lastUpdated: '最后更新',
        refresh: '刷新',
        autoRefresh: '每5分钟自动刷新',
        loading: '正在加载市场数据...',
        error: '数据加载失败',

        // Dimension A
        liquidityTitle: '流动性 — 水位',
        netLiquidity: '净流动性',
        wow: '周环比变化',
        fedBs: '美联储资产负债表',
        tga: '财政部一般账户',
        rrp: '逆回购',
        yield10y: '美国10年期收益率',
        yieldWarning: '收益率警戒',

        // Dimension B
        structureTitle: '市场结构 — 健康度',
        hygTlt: 'HYG / TLT 比率',
        divergence: '背离风险',
        divergenceDesc: 'HYG下跌而SPY上涨',
        breadth: '市场广度',
        breadthDesc: 'QQQ vs IWM — 分化越大广度越窄',
        trueBreadth: '真实广度 (RSP/SPY)',
        trueBreadthDesc: '等权重 vs 市值加权 — 比值下降=广度收窄',

        // Dimension C
        sentimentTitle: '市场情绪 — 恐惧',
        vix: 'VIX 恐慌指数',
        vvix: 'VVIX 波动率的波动率',
        hedging: '机构对冲信号',
        hedgingDesc: 'VVIX飙升但市场平静',

        // Signals
        signalGreen: '正常',
        signalYellow: '警戒',
        signalRed: '警报',
        trillion: '万亿',
        billion: '亿',

        // Trend Charts
        trendTitle: '历史趋势',
        trendSubtitle: '指标长期变化走势',
        range30d: '30天',
        range60d: '60天',
        range90d: '90天',
        noHistory: '暂无历史数据。数据将随时间积累。',
    },
} as const;

export type DictKey = keyof typeof dict.en;
