// ============================================================
// Smart Money Dashboard — Bilingual Dictionary (EN / 中文) V2
// ============================================================

export const dict = {
    en: {
        title: 'Smart Money Dashboard',
        subtitle: 'Liquidity · Structure · Sentiment · Defense',
        lastUpdated: 'Last Updated',
        version: 'v0.1.1', // Bump version for verification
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
        breadthDesc: 'QQQ significantly > IWM = Narrow Breadth',
        trueBreadth: 'True Breadth (RSP/SPY)',
        trueBreadthDesc: 'Equal-weight vs Cap-weight — declining = narrow breadth',

        // Dimension C
        sentimentTitle: 'Sentiment — The Fear',
        vix: 'VIX',
        vvix: 'VVIX',
        hedging: 'Smart Money Hedging',
        hedgingDesc: 'VVIX spike while market calm',

        // Dimension D: Defensive (V2)
        defensiveTitle: 'Defensive Assets — The Shelter',
        gold: 'Gold',
        goldDesc: 'Safe haven demand',
        dxy: 'USD Index (DXY)',
        dxyDesc: 'Dollar strength',
        usdJpy: 'USD/JPY',
        usdJpyDesc: 'Carry trade barometer — JPY surge = risk off',

        // Market Climate (V2)
        climateTitle: 'Market Climate',
        defcon: 'DEFCON',
        riskOn: 'Risk On — Healthy',
        caution: 'Caution — Divergence',
        riskOff: 'Risk Off — Cash is King',
        flagsActive: 'Flags Active',
        adviceRiskOn: 'Normal conditions. Stay the course.',
        adviceCaution: 'Mixed signals. Reduce leverage, tighten stops.',
        adviceRiskOff: 'Multiple red flags. Raise cash, hedge positions.',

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
        range180d: '180D',
        range360d: '360D',
        range3y: '3Y',
        noHistory: 'No historical data yet. Data will accumulate over time.',

        // Flag names (V2)
        flagYieldStress: 'Yield Stress',
        flagHygDivergence: 'HYG Divergence',
        flagNarrowBreadth: 'Narrow Breadth',
        flagTrueBreadth: 'True Breadth Decline',
        flagVixElevated: 'VIX Elevated',
        flagSmartHedging: 'Smart Money Hedging',
        flagGoldFlight: 'Gold Flight-to-Safety',
        flagYenSurge: 'Yen Surge',
        flagQqqIwmGap: 'QQQ/IWM Gap',
        flagNetLiquidityStress: 'Net Liquidity Stress',
        flagCreditStress: 'Credit Stress',
    },
    zh: {
        title: '聪明钱仪表盘',
        subtitle: '流动性 · 市场结构 · 情绪 · 防御',
        lastUpdated: '最后更新',
        version: '版本 v0.1.1',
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
        breadthDesc: 'QQQ大幅跑赢IWM = 广度收窄',
        trueBreadth: '真实广度 (RSP/SPY)',
        trueBreadthDesc: '等权重 vs 市值加权 — 比值下降=广度收窄',

        // Dimension C
        sentimentTitle: '市场情绪 — 恐惧',
        vix: 'VIX 恐慌指数',
        vvix: 'VVIX 波动率的波动率',
        hedging: '机构对冲信号',
        hedgingDesc: 'VVIX飙升但市场平静',

        // Dimension D: Defensive (V2)
        defensiveTitle: '避险资产 — 防空洞',
        gold: '黄金',
        goldDesc: '避险需求指标',
        dxy: '美元指数 (DXY)',
        dxyDesc: '美元强弱',
        usdJpy: '美元/日元',
        usdJpyDesc: '套利交易风向标 — 日元飙升=避险',

        // Market Climate (V2)
        climateTitle: '市场气候',
        defcon: '防御等级',
        riskOn: '安全 — 风险偏好',
        caution: '警戒 — 信号分化',
        riskOff: '危险 — 现金为王',
        flagsActive: '风险标记',
        adviceRiskOn: '市况正常，保持现有策略。',
        adviceCaution: '信号混杂，降低杠杆，收紧止损。',
        adviceRiskOff: '多项红旗触发，增加现金比例，对冲持仓。',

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
        range180d: '180天',
        range360d: '360天',
        range3y: '3年',
        noHistory: '暂无历史数据。数据将随时间积累。',

        // Flag names (V2)
        flagYieldStress: '收益率压力',
        flagHygDivergence: 'HYG背离',
        flagNarrowBreadth: '广度收窄',
        flagTrueBreadth: '真实广度下降',
        flagVixElevated: 'VIX偏高',
        flagSmartHedging: '机构对冲',
        flagGoldFlight: '黄金避险',
        flagYenSurge: '日元飙升',
        flagQqqIwmGap: 'QQQ/IWM分化',
        flagNetLiquidityStress: '流动性压力',
        flagCreditStress: '信用压力',
    },
} as const;

export type DictKey = keyof typeof dict.en;
