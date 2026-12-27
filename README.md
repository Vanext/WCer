# Smart Money Dashboard (SmartMoney Dash) 开发与构建文档

本文档旨在为其他 AI 模型或新的开发者提供关于本项目的全面构建细节、架构设计和核心业务逻辑指导。通过阅读本文档，您可以快速掌握该项目的技术骨架及数据流向。

## 1. 项目概述 (Project Overview)
**Smart Money Dashboard** 是一个面向宏观交易和量化分析的综合市场看板。它通过追踪央行流动性、信用市场结构（垃圾债与国债比）、市场情绪（VIX/VVIX）以及避险资产动向，来推演出当前市场的「Defcon 风险等级」，为交易决策提供数据支撑。

## 2. 技术栈 (Tech Stack)
- **框架**: Next.js 16 (App Router 模式) + React 19
- **样式**: Tailwind CSS v4 + Lucide React 图标
- **图表**: Recharts (用于渲染流动性历史线图和百分位图表)
- **数据库**: Supabase (PostgreSQL)，主要使用 Supabase JS Client 进行 Serverless 交互
- **语言**: TypeScript (严格模式)

## 3. 数据源架构 (Data Sources Architecture)
本项目采用「四源混合架构」来保证数据的准确性和低延迟，所有数据集中在 `src/app/api/market-data/route.ts` 处理：

1. **FRED (美联储经济数据)**
   - 目标: 提取宏观流动性指标。
   - 字段: `WALCL` (总资产负债表), `WTREGEN` (TGA 账户), `RRPONTSYD` (逆回购), `DGS10` (10年期美债收益率)。
2. **FinnHub API**
   - 目标: 获取高频、实时的核心 ETF 报价。
   - 标的: `SPY`, `QQQ`, `IWM`, `HYG` (高收益债), `TLT` (20年期以上国债), `RSP` (标普500等权)。
3. **Yahoo Finance**
   - 目标: 抓取指数、外汇及期货的 15m/5d K线数据，以手动计算日内变化。
   - 标的: `^VIX`, `^VVIX`, `^TNX`, `GC=F` (黄金), `DX-Y.NYB` (美元指数), `JPY=X` (日元汇率)。
4. **Twelve Data** (*按需储备在 API 层面*)
   - 目标: 技术指标提取 (如 RSI, EMA)。

## 4. 核心业务逻辑 (Core Business Logic)

### 4.1 净流动性计算 (Net Liquidity)
公式：`Net Liquidity (Billion) = (WALCL - TGA) / 1000 - RRP`
逻辑描述：美联储的流动性释放被 TGA（财政部一般账户）和 RRP（隔夜逆回购）吸收后，真正留在金融系统中的「净活跃资金」。通过比对当前值与历史区间的百分位 (Percentile)，判定流动性是处于充裕还是枯竭状态。

### 4.2 市场结构与预警信号 (Market Signals & Flags)
系统设置了多个信号触发器（分为 Green/Yellow/Red）：
- **金丝雀预警 (Credit Stress)**: `HYG / TLT` 比值。垃圾债与国债的走势背离通常是美股下跌的先行指标。
- **市场宽幅 (Breadth)**: `RSP / SPY` 比值，反映等权重与市值加权的差异。若巨头支撑指数但个股普跌，则触发宽幅预警。
- **聪明钱对冲 (Smart Hedging)**: `^VVIX` (VIX的波动率)。若 SPY 上涨但 VVIX 飙升（>110），说明机构在恐慌性买入看跌期权。
- **避险异动 (Flight to Safety)**: 黄金 (`GC=F`) 飙升且 SPY 下跌，或日元 (`JPY=X`) 大幅升值。
- **流动性顶背离**: SPY 价格走高，但 Net Liquidity 连续 20 天呈下降趋势。

### 4.3 风险等级评判 (Defcon Level)
系统会汇集所有 Red Flags (权重视为2) 和 Yellow Flags (权重视为1)，综合计算总得分：
- **Level 1 (Risk-on)**: 得分 <= 1，市况健康。
- **Level 2 (Risk-on)**: 得分 <= 3，基本安全，需关注局部异动。
- **Level 3 (Caution)**: 得分 <= 5，信号混杂，建议降低杠杆。
- **Level 4 (Risk-off)**: 得分 <= 8，高风险，增加现金。
- **Level 5 (Risk-off)**: 得分 > 8，最高警报，大幅增加现金比例，全面对冲。

## 5. 数据库设计与历史快照 (Database & Snapshots)
- **表名**: `market_snapshots`
- **目的**: 存储每天的流动性和各类资产指标比值快照，以提供时序数据分析和历史百分位 (Percentile) 计算支撑。
- **自动抓取机制**: 
  - API 路由判定在美东时间闭市（或早盘特定窗口）被访问时，会异步将当天数据插入 Supabase，并校验重复写入。
- **历史回溯脚本**: `scripts/backfill-history.ts` 和 `scripts/backfill-3y.ts`。在部署新环境或重置数据库时，通过 Yahoo Finance 和 FRED 抓取过去多年数据合并推送到 Supabase。

## 6. 本地开发与部署指南 (Development & Deployment)

### 6.1 环境变量配置 (`.env.local`)
运行本项目前，必须在根目录配置以下环境变量：
```env
# 第三方 API Keys
FINNHUB_API_KEY=your_finnhub_key
FRED_API_KEY=your_fred_key

# Supabase (数据库)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### 6.2 常用命令
- 安装依赖: `npm install`
- 启动开发环境: `npm run dev`
- 生产构建: `npm run build`
- 运行回溯脚本 (用于初始化历史数据): `npx tsx scripts/backfill-3y.ts`

### 7. 项目托管与部署 (Repository & Deployment)
- **GitHub 仓库**: [https://github.com/Vanext/WCer.git](https://github.com/Vanext/WCer.git)
- **部署平台**: [Vercel](https://vercel.com/)
- **部署维护**:
  - **自动部署**: 推送到 `main` 分支后，Vercel 会自动检测并开始生产环境构建。
  - **手动部署**: 也可以通过运行项目根目录下的 `./scripts/deploy.sh` 脚本进行生产环境强制发布。
  - **注意事项**: 修改核心 API 或数据计算逻辑后，建议先在本地运行 `npm run build` 确保类型检查通过，再推送到 GitHub。

### 8. AI 协同与修改规则 (Rules for AI Agents)
- **修改 UI 组件时**: 遵循 Tailwind CSS 开发规范，请将具有独立复用性的模块抽离至 `src/components/` 目录下。该组件库基于深浅色模式适配，应优先使用 CSS 变量 (如 `bg-background`, `text-foreground`) 进行渲染。
- **扩展后端 API 时**: 涉及金融数据获取，必须在 `src/app/api/market-data/route.ts` 内部基于 `Promise.all` 并行获取数据，保持 API 响应时间在 1 秒以内。若 API 不稳定，需增加 fallback 或容错防御性检查。
- **类型安全 (Type Safety)**: 所有共享的结构体和接口类型必须集中在 `src/lib/types.ts` 定义，杜绝使用 `any`。

欢迎其他 AI 工程师或人类同僚为本项目的维护添砖加瓦！

## 9. 开源协议 (License)

本项目基于 [MIT License](./LICENSE) 开源。
