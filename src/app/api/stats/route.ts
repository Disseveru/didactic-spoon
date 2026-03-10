import { NextResponse } from "next/server";
import { getBotStats, getLiquidations } from "@/lib/db";

export async function GET() {
  try {
    const stats = getBotStats();
    const recentLiquidations = getLiquidations(100);

    // Calculate profit over time for chart
    const profitByDay: Record<string, number> = {};
    for (const liq of recentLiquidations) {
      if (liq.status !== "success" || !liq.profit_usd) continue;
      const date = new Date(liq.executed_at * 1000).toISOString().split("T")[0];
      profitByDay[date] = (profitByDay[date] || 0) + (liq.net_profit_usd || 0);
    }

    const profitChart = Object.entries(profitByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30) // Last 30 days
      .map(([date, profit]) => ({ date, profit: parseFloat(profit.toFixed(4)) }));

    // Chain breakdown
    const chainStats: Record<string, { count: number; profit: number }> = {};
    for (const liq of recentLiquidations) {
      if (!chainStats[liq.chain]) chainStats[liq.chain] = { count: 0, profit: 0 };
      chainStats[liq.chain].count++;
      if (liq.status === "success") {
        chainStats[liq.chain].profit += liq.net_profit_usd || 0;
      }
    }

    return NextResponse.json({
      stats,
      profitChart,
      chainStats,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
