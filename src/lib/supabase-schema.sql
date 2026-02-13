-- ============================================================
-- Smart Money Dashboard — Supabase Schema
-- Run this SQL in your Supabase SQL Editor (Dashboard → SQL)
-- ============================================================

-- 市场数据快照表 (每次刷新存一条)
CREATE TABLE IF NOT EXISTS market_snapshots (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at    TIMESTAMPTZ DEFAULT now() NOT NULL,

  -- 关键指标独立列 (方便查询 & 图表)
  net_liquidity   FLOAT,            -- 净流动性 (billions)
  yield_10y       FLOAT,            -- 10年期收益率
  vix             FLOAT,            -- VIX
  vvix            FLOAT,            -- VVIX
  spy_price       FLOAT,            -- SPY 价格
  hyg_tlt_ratio   FLOAT,            -- HYG/TLT 比率
  rsp_spy_ratio   FLOAT,            -- RSP/SPY 真实广度

  -- 完整 JSON 快照 (保留全部数据，未来扩展用)
  raw_data        JSONB
);

-- 按时间排序的索引
CREATE INDEX IF NOT EXISTS idx_snapshots_created_at
  ON market_snapshots (created_at DESC);

-- 每天最多保留 288 条 (5min 间隔 × 24h)
-- 超过 90 天的数据可定期清理：
-- DELETE FROM market_snapshots WHERE created_at < now() - INTERVAL '90 days';

-- Row Level Security (可选，如需公开读取)
ALTER TABLE market_snapshots ENABLE ROW LEVEL SECURITY;

-- 允许匿名读取
CREATE POLICY "Allow anonymous read" ON market_snapshots
  FOR SELECT USING (true);

-- 允许匿名插入 (仪表盘自动写入)
CREATE POLICY "Allow anonymous insert" ON market_snapshots
  FOR INSERT WITH CHECK (true);
