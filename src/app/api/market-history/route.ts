// ============================================================
// Smart Money Dashboard — Market History API Route
// Returns historical snapshots from Supabase
// ============================================================

import { NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function GET(request: Request) {
    if (!isSupabaseConfigured() || !supabase) {
        return NextResponse.json(
            { error: 'Supabase not configured', data: [] },
            { status: 200 }
        );
    }

    // Parse range from query params (default 30 days)
    const { searchParams } = new URL(request.url);
    const days = Math.min(parseInt(searchParams.get('days') || '30', 10), 90);
    const since = new Date();
    since.setDate(since.getDate() - days);

    try {
        const { data, error } = await supabase
            .from('market_snapshots')
            .select('created_at, net_liquidity, yield_10y, vix, vvix, spy_price, hyg_tlt_ratio, rsp_spy_ratio')
            .gte('created_at', since.toISOString())
            .order('created_at', { ascending: true })
            .limit(2000);

        if (error) {
            return NextResponse.json(
                { error: error.message, data: [] },
                { status: 200 }
            );
        }

        return NextResponse.json(
            { data: data || [], count: data?.length || 0 },
            {
                headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30' },
            }
        );
    } catch (e) {
        return NextResponse.json(
            { error: e instanceof Error ? e.message : 'Unknown error', data: [] },
            { status: 200 }
        );
    }
}
