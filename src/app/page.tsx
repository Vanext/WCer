import type { Metadata } from 'next';
import Dashboard from '@/components/Dashboard';

export const metadata: Metadata = {
  title: 'Smart Money Dashboard | 聪明钱仪表盘',
  description: 'Real-time liquidity, market structure, and sentiment monitoring. 实时流动性、市场结构与情绪监控。',
};

export default function HomePage() {
  return <Dashboard />;
}
