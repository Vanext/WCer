// ============================================================
// Smart Money Dashboard — Financial Glossary (金融术语词典)
// Each entry: term, zhExplain (是什么), zhSignal (有什么指向性)
// ============================================================

export interface GlossaryEntry {
    term: string;
    zhExplain: string;
    zhSignal: string;
}

export const glossary: Record<string, GlossaryEntry> = {
    netLiquidity: {
        term: 'Net Liquidity / 净流动性',
        zhExplain:
            '美联储资产负债表规模减去财政部一般账户(TGA)和逆回购(RRP)后的实际可用流动性。这是衡量市场"水位"最重要的指标。',
        zhSignal:
            '净流动性上升 → 市场资金充裕 → 利好风险资产（股市）。净流动性下降 → 资金趋紧 → 风险资产承压。它是SPY走势的领先指标。',
    },
    fedBalanceSheet: {
        term: 'Fed Balance Sheet / 美联储资产负债表 (WALCL)',
        zhExplain:
            '美联储持有的全部证券和贷款的总价值。QE(量化宽松)时增加，QT(缩表)时减少。',
        zhSignal:
            '资产负债表扩张 → 央行在向市场注入资金 → 利好股市。缩表 → 在抽走流动性 → 对股市形成压力。',
    },
    tga: {
        term: 'Treasury General Account / 财政部一般账户',
        zhExplain:
            '美国财政部在美联储的"支票账户"。政府发债筹钱后资金会先存在这里，花钱时从这里支出。',
        zhSignal:
            'TGA下降 → 财政部在花钱 → 资金流入市场 → 利好股市。TGA上升 → 政府在从市场抽取资金（如发债多、税收季）→ 利空。',
    },
    rrp: {
        term: 'Reverse Repo / 逆回购 (RRP)',
        zhExplain:
            '金融机构把闲余资金存放在美联储过夜获取利息的工具。RRP余额反映了市场上"停着不用"的钱有多少。',
        zhSignal:
            'RRP下降 → 资金从美联储回流到市场 → 增加市场流动性 → 利好。RRP上升 → 资金更愿意躺在美联储 → 减少市场资金。',
    },
    yield10Y: {
        term: 'US 10Y Treasury Yield / 美国10年期国债收益率',
        zhExplain:
            '美国政府10年期借款利率，被视为全球"无风险利率"的基准。影响房贷、企业融资成本。',
        zhSignal:
            '收益率上升 → 借钱更贵 → 对股市（尤其科技股）形成压力。超过4.2%时进入警戒区，超过4.5%为危险信号。收益率下降 → 资金成本降低 → 利好风险资产。',
    },
    hygTlt: {
        term: 'HYG/TLT Ratio / 高收益债与国债比率',
        zhExplain:
            'HYG是高收益（垃圾债券）ETF，TLT是20年以上国债ETF。这个比值衡量市场对信用风险的态度。',
        zhSignal:
            '比值上升 → 投资者愿意承担风险（买垃圾债、卖国债）→ Risk-on。比值下降 → 投资者逃向安全资产 → Risk-off，对股市是警告。',
    },
    divergence: {
        term: 'Credit-Equity Divergence / 信用-股票背离',
        zhExplain:
            '当高收益债(HYG)下跌但股票(SPY)还在上涨时出现的危险信号。历史上多次出现在大跌之前。',
        zhSignal:
            '🔴 背离出现 → 信用市场已在定价风险但股市还在乐观 → 这是"聪明钱"在撤退的标志 → 高度警惕！',
    },
    breadth: {
        term: 'Market Breadth / 市场广度 (QQQ vs IWM)',
        zhExplain:
            '衡量上涨是"全面开花"还是"少数巨头带动"。QQQ代表大盘科技股，IWM代表小盘股。',
        zhSignal:
            'QQQ大涨而IWM落后 → 只有少数大股票在涨，广度差 → 牛市根基不稳。两者同步上涨 → 广度健康 → 牛市可持续。',
    },
    trueBreadth: {
        term: 'True Breadth / 真实广度 (RSP/SPY)',
        zhExplain:
            'RSP是等权重S&P 500 ETF（500只股票权重相同），SPY是市值加权（大股票权重大）。RSP/SPY比值是A/D线更可靠的替代。',
        zhSignal:
            '比值上升 → 多数股票在参与上涨 → 广度健康。比值下降 → 大盘靠AAPL/NVDA等巨头撑着，多数股票已走弱 → 牛市末期特征。',
    },
    vix: {
        term: 'VIX / 恐慌指数',
        zhExplain:
            'CBOE波动率指数，衡量市场对未来30天S&P 500波动预期。被称为"华尔街恐惧指标"。',
        zhSignal:
            'VIX < 15 → 市场极度平静（可能自满）。15-20 → 正常。20-30 → 紧张。> 30 → 恐慌，但也常是抄底时机（别人恐惧时贪婪）。',
    },
    vvix: {
        term: 'VVIX / 波动率的波动率',
        zhExplain:
            'VIX的VIX。衡量机构交易员买VIX期权（对冲保险）的积极程度。比VIX本身更"聪明"。',
        zhSignal:
            'VVIX飙升至110以上 → 机构在大量买保险 → "聪明钱"预感风险即将到来。如果此时SPY还是绿色（看起来平静），说明暗流涌动。',
    },
    hedging: {
        term: 'Smart Money Hedging / 机构对冲信号',
        zhExplain:
            '当VVIX > 110且SPY仍在上涨时触发的复合信号。表示机构一边持有多头一边大量买保险。',
        zhSignal:
            '🔴 这是最强的预警信号之一。历史上在2018年2月暴跌、2020年2月崩盘前都出现过。意味着"表面平静，水下暗流涌动"。',
    },
    spy: {
        term: 'SPY / S&P 500 ETF',
        zhExplain:
            '追踪美国标普500指数的ETF，包含美国市值最大的500家公司，是全球最重要的股票市场风向标。',
        zhSignal:
            '观察SPY日涨跌幅：正 → 多头控盘。负 → 空头施压。结合其他信号，SPY涨但底层健康指标恶化 = 危险。',
    },
};

export type GlossaryKey = keyof typeof glossary;
