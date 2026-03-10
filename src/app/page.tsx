"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Activity,
  TrendingUp,
  Zap,
  Wallet,
  Settings,
  RefreshCw,
  Play,
  Square,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Clock,
  BarChart3,
  Layers,
  DollarSign,
  Hash,
  ExternalLink,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";

interface BotStats {
  total_liquidations: number;
  total_profit_usd: number;
  total_gas_cost_usd: number;
  total_net_profit_usd: number;
  successful_liquidations: number;
  failed_attempts: number;
  last_scan_at?: number;
  bot_started_at?: number;
  is_running: number;
  wallet_address?: string;
}

interface BotStatus {
  running: boolean;
  walletAddress: string;
  walletBalances: Record<string, string>;
  enabledChains: string[];
  liquidatorContracts: Record<string, string>;
  config: {
    minProfitUsd: number;
    maxGasPriceGwei: number;
    monitorIntervalMs: number;
  };
}

interface Liquidation {
  id: number;
  tx_hash: string;
  chain: string;
  vault_address: string;
  debt_token_symbol?: string;
  collateral_token_symbol?: string;
  debt_liquidated: string;
  profit: string;
  profit_usd?: number;
  net_profit_usd?: number;
  gas_cost_usd?: number;
  status: string;
  executed_at: number;
  block_number?: number;
}

interface BotEvent {
  id: number;
  event_type: string;
  chain?: string;
  message: string;
  created_at: number;
}

interface ProfitDataPoint {
  date: string;
  profit: number;
}

const CHAIN_COLORS: Record<string, string> = {
  arbitrum: "#12AAFF",
  base: "#0052FF",
  optimism: "#FF0420",
  polygon: "#8247E5",
};

const CHAIN_LABELS: Record<string, string> = {
  arbitrum: "Arbitrum",
  base: "Base",
  optimism: "Optimism",
  polygon: "Polygon",
};

const EVENT_COLORS: Record<string, string> = {
  SUCCESS: "#22c55e",
  ERROR: "#ef4444",
  WARN: "#f59e0b",
  OPPORTUNITY: "#a855f7",
  EXECUTE: "#3b82f6",
  TX_SENT: "#06b6d4",
  SCAN: "#94a3b8",
  START: "#22c55e",
  STOP: "#ef4444",
  INFO: "#94a3b8",
  GAS: "#f97316",
  CONFIG: "#64748b",
  SKIP: "#78716c",
};

function formatTimestamp(ts: number): string {
  return new Date(ts * 1000).toLocaleString();
}

function formatRelative(ts: number): string {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function formatAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "blue",
  prefix = "",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
  prefix?: string;
}) {
  const colorClasses: Record<string, string> = {
    blue: "from-blue-500/10 to-blue-600/5 border-blue-500/20",
    green: "from-emerald-500/10 to-emerald-600/5 border-emerald-500/20",
    purple: "from-purple-500/10 to-purple-600/5 border-purple-500/20",
    orange: "from-orange-500/10 to-orange-600/5 border-orange-500/20",
    red: "from-red-500/10 to-red-600/5 border-red-500/20",
  };

  const iconColors: Record<string, string> = {
    blue: "text-blue-400",
    green: "text-emerald-400",
    purple: "text-purple-400",
    orange: "text-orange-400",
    red: "text-red-400",
  };

  return (
    <div className={`glass rounded-xl p-5 bg-gradient-to-br ${colorClasses[color]} border`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-slate-400 text-sm font-medium">{title}</span>
        <Icon className={`w-5 h-5 ${iconColors[color]}`} />
      </div>
      <div className="text-2xl font-bold text-white mb-1">
        {prefix}{typeof value === "number" ? value.toLocaleString(undefined, { maximumFractionDigits: 4 }) : value}
      </div>
      {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<BotStats | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [liquidations, setLiquidations] = useState<Liquidation[]>([]);
  const [events, setEvents] = useState<BotEvent[]>([]);
  const [profitChart, setProfitChart] = useState<ProfitDataPoint[]>([]);
  const [chainStats, setChainStats] = useState<Record<string, { count: number; profit: number }>>({});
  const [loading, setLoading] = useState(true);
  const [botActionLoading, setBotActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "liquidations" | "events">("overview");

  const fetchData = useCallback(async () => {
    try {
      const [statusRes, statsRes, liquidationsRes, eventsRes] = await Promise.all([
        fetch("/api/status"),
        fetch("/api/stats"),
        fetch("/api/liquidations?limit=50"),
        fetch("/api/events?limit=100"),
      ]);

      const [statusData, statsData, liquidationsData, eventsData] = await Promise.all([
        statusRes.json(),
        statsRes.json(),
        liquidationsRes.json(),
        eventsRes.json(),
      ]);

      if (statusData.status) setBotStatus(statusData.status);
      if (statusData.stats) setStats(statusData.stats);
      if (statsData.profitChart) setProfitChart(statsData.profitChart);
      if (statsData.chainStats) setChainStats(statsData.chainStats);
      if (liquidationsData.liquidations) setLiquidations(liquidationsData.liquidations);
      if (eventsData.events) setEvents(eventsData.events);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [fetchData]);

  const toggleBot = async () => {
    if (!botStatus) return;
    setBotActionLoading(true);
    try {
      const action = botStatus.running ? "stop" : "start";
      await fetch("/api/bot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await new Promise((r) => setTimeout(r, 1000));
      await fetchData();
    } finally {
      setBotActionLoading(false);
    }
  };

  const chainChartData = Object.entries(chainStats).map(([chain, data]) => ({
    chain: CHAIN_LABELS[chain] || chain,
    count: data.count,
    profit: parseFloat(data.profit.toFixed(2)),
    color: CHAIN_COLORS[chain] || "#94a3b8",
  }));

  const isRunning = botStatus?.running || stats?.is_running === 1;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400">
          <RefreshCw className="w-6 h-6 animate-spin" />
          <span>Loading dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0f1e]">
      {/* Header */}
      <header className="border-b border-white/5 glass sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-white text-lg leading-none">FlashLiquidator</h1>
              <p className="text-xs text-slate-500 mt-0.5">Instadapp Fluid • L2 Focus</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Bot Status Badge */}
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                isRunning
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  : "bg-slate-800/50 border-slate-700 text-slate-400"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${isRunning ? "bg-emerald-400 status-indicator running" : "bg-slate-500"}`}
              />
              {isRunning ? "Bot Active" : "Bot Idle"}
            </div>

            {/* Start/Stop Button */}
            <button
              onClick={toggleBot}
              disabled={botActionLoading}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                isRunning
                  ? "bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30"
                  : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30"
              } disabled:opacity-50`}
            >
              {botActionLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isRunning ? (
                <Square className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              {isRunning ? "Stop Bot" : "Start Bot"}
            </button>

            <button onClick={fetchData} className="p-2 glass glass-hover rounded-lg text-slate-400 hover:text-white transition-colors">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Warning if not configured */}
        {!botStatus?.walletAddress || botStatus.walletAddress === "Not configured" ? (
          <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-amber-400 font-medium text-sm">Wallet Not Configured</p>
              <p className="text-amber-400/70 text-xs mt-1">
                Set the <code className="bg-amber-500/20 px-1 rounded">PRIVATE_KEY</code> environment variable to enable the liquidation bot.
                Add it to the Cursor Secrets dashboard or create a <code className="bg-amber-500/20 px-1 rounded">.env</code> file.
              </p>
            </div>
          </div>
        ) : null}

        {/* Warning if no liquidator deployed */}
        {botStatus && Object.keys(botStatus.liquidatorContracts).length === 0 && (
          <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-blue-400 font-medium text-sm">Liquidator Contract Not Deployed</p>
              <p className="text-blue-400/70 text-xs mt-1">
                Deploy the FlashLiquidator contract first: <code className="bg-blue-500/20 px-1 rounded">npm run deploy:arbitrum</code> or{" "}
                <code className="bg-blue-500/20 px-1 rounded">npm run deploy:base</code>
              </p>
            </div>
          </div>
        )}

        {/* Wallet Info */}
        {botStatus?.walletAddress && botStatus.walletAddress !== "Not configured" && (
          <div className="glass rounded-xl p-4 mb-6 border border-white/5 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-slate-300">
              <Wallet className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-mono">{botStatus.walletAddress}</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {Object.entries(botStatus.walletBalances).map(([chain, balance]) => (
                <div key={chain} className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: CHAIN_COLORS[chain] || "#94a3b8" }}
                  />
                  <span className="text-xs text-slate-400">
                    {CHAIN_LABELS[chain]}: <span className="text-white">{parseFloat(balance).toFixed(4)} ETH</span>
                  </span>
                </div>
              ))}
            </div>
            {stats?.last_scan_at && (
              <div className="ml-auto text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Last scan: {formatRelative(stats.last_scan_at)}
              </div>
            )}
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="Total Net Profit"
            value={`$${(stats?.total_net_profit_usd || 0).toFixed(4)}`}
            subtitle="After gas costs"
            icon={DollarSign}
            color="green"
          />
          <StatCard
            title="Successful Liquidations"
            value={stats?.successful_liquidations || 0}
            subtitle={`${stats?.failed_attempts || 0} failed`}
            icon={CheckCircle}
            color="blue"
          />
          <StatCard
            title="Total Profit (Gross)"
            value={`$${(stats?.total_profit_usd || 0).toFixed(4)}`}
            subtitle="Before gas costs"
            icon={TrendingUp}
            color="purple"
          />
          <StatCard
            title="Gas Costs"
            value={`$${(stats?.total_gas_cost_usd || 0).toFixed(4)}`}
            subtitle="Total spent on gas"
            icon={Activity}
            color="orange"
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          {/* Profit Chart */}
          <div className="lg:col-span-2 glass rounded-xl p-5 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-400" />
                Daily Net Profit (USD)
              </h2>
              <span className="text-xs text-slate-500">Last 30 days</span>
            </div>
            {profitChart.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={profitChart}>
                  <defs>
                    <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#64748b", fontSize: 10 }}
                    tickFormatter={(v) => v.slice(5)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(10,15,30,0.95)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(v: number) => [`$${v.toFixed(4)}`, "Net Profit"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    stroke="#22c55e"
                    strokeWidth={2}
                    fill="url(#profitGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-600 text-sm">
                No profit data yet. Start the bot to begin liquidating.
              </div>
            )}
          </div>

          {/* Chain Breakdown */}
          <div className="glass rounded-xl p-5 border border-white/5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-4">
              <Layers className="w-4 h-4 text-purple-400" />
              Chain Activity
            </h2>
            {chainChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={chainChartData} barSize={24}>
                  <XAxis dataKey="chain" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(10,15,30,0.95)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Liquidations" radius={4}>
                    {chainChartData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} opacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex flex-col items-center justify-center text-slate-600 text-sm gap-3">
                <Layers className="w-8 h-8 opacity-30" />
                <span>No chain activity yet</span>
              </div>
            )}

            {/* Deployed Contracts */}
            {botStatus && Object.entries(botStatus.liquidatorContracts).length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-slate-500 font-medium">Deployed Contracts:</p>
                {Object.entries(botStatus.liquidatorContracts).map(([chain, addr]) => (
                  <div key={chain} className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ background: CHAIN_COLORS[chain] || "#94a3b8" }}
                      />
                      <span className="text-xs text-slate-400">{CHAIN_LABELS[chain]}</span>
                    </div>
                    <span className="text-xs font-mono text-slate-500">{formatAddress(addr)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 glass p-1 rounded-xl border border-white/5 w-fit">
          {(["overview", "liquidations", "events"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                activeTab === tab
                  ? "bg-white/10 text-white"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === "overview" && (
          <div className="glass rounded-xl border border-white/5">
            <div className="p-4 border-b border-white/5">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-slate-400" />
                Bot Configuration
              </h2>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Min Profit Threshold</p>
                <p className="text-white font-medium">${botStatus?.config.minProfitUsd || 5}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Max Gas Price</p>
                <p className="text-white font-medium">{botStatus?.config.maxGasPriceGwei || 10} Gwei</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Scan Interval</p>
                <p className="text-white font-medium">{((botStatus?.config.monitorIntervalMs || 15000) / 1000).toFixed(0)}s</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Enabled Chains</p>
                <div className="flex flex-wrap gap-1">
                  {(botStatus?.enabledChains || []).map((c) => (
                    <span
                      key={c}
                      className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{
                        background: `${CHAIN_COLORS[c]}20`,
                        color: CHAIN_COLORS[c] || "#94a3b8",
                        border: `1px solid ${CHAIN_COLORS[c]}40`,
                      }}
                    >
                      {CHAIN_LABELS[c] || c}
                    </span>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Protocol</p>
                <p className="text-white font-medium">Instadapp Fluid</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Flash Loan Provider</p>
                <p className="text-white font-medium">Instadapp Aggregator</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "liquidations" && (
          <div className="glass rounded-xl border border-white/5 overflow-hidden">
            <div className="p-4 border-b border-white/5">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Hash className="w-4 h-4 text-blue-400" />
                Liquidation History ({liquidations.length})
              </h2>
            </div>
            {liquidations.length === 0 ? (
              <div className="p-12 text-center">
                <Zap className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">No liquidations yet</p>
                <p className="text-slate-600 text-xs mt-1">Start the bot to begin finding and executing liquidations</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      {["Chain", "Vault", "Pair", "Debt", "Net Profit", "Gas", "Status", "Time", "TX"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-slate-500 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {liquidations.map((liq) => (
                      <tr key={liq.id} className="hover:bg-white/2 transition-colors">
                        <td className="px-4 py-3">
                          <span
                            className="text-xs px-2 py-0.5 rounded-full font-medium"
                            style={{
                              background: `${CHAIN_COLORS[liq.chain] || "#94a3b8"}20`,
                              color: CHAIN_COLORS[liq.chain] || "#94a3b8",
                            }}
                          >
                            {CHAIN_LABELS[liq.chain] || liq.chain}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-400">
                          {formatAddress(liq.vault_address)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-300">
                          {liq.debt_token_symbol || "?"} → {liq.collateral_token_symbol || "?"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {liq.debt_token_symbol ? `${parseFloat(liq.debt_liquidated).toFixed(4)} ${liq.debt_token_symbol}` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className={liq.net_profit_usd && liq.net_profit_usd > 0 ? "text-emerald-400" : "text-red-400"}>
                            ${(liq.net_profit_usd || 0).toFixed(4)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          ${(liq.gas_cost_usd || 0).toFixed(4)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              liq.status === "success"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-red-500/15 text-red-400"
                            }`}
                          >
                            {liq.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatRelative(liq.executed_at)}
                        </td>
                        <td className="px-4 py-3">
                          {!liq.tx_hash.startsWith("failed_") && (
                            <a
                              href={`https://arbiscan.io/tx/${liq.tx_hash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:text-blue-300 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "events" && (
          <div className="glass rounded-xl border border-white/5 overflow-hidden">
            <div className="p-4 border-b border-white/5">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-400" />
                Bot Activity Log
              </h2>
            </div>
            <div className="divide-y divide-white/5 max-h-[600px] overflow-y-auto">
              {events.length === 0 ? (
                <div className="p-12 text-center">
                  <Activity className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                  <p className="text-slate-500 text-sm">No events yet</p>
                </div>
              ) : (
                events.map((event) => (
                  <div key={event.id} className="px-4 py-3 flex items-start gap-3 hover:bg-white/2 transition-colors">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="text-xs px-2 py-0.5 rounded font-mono font-bold flex-shrink-0"
                        style={{
                          background: `${EVENT_COLORS[event.event_type] || "#94a3b8"}20`,
                          color: EVENT_COLORS[event.event_type] || "#94a3b8",
                        }}
                      >
                        {event.event_type}
                      </span>
                      {event.chain && (
                        <span
                          className="text-xs px-1.5 py-0.5 rounded flex-shrink-0"
                          style={{
                            background: `${CHAIN_COLORS[event.chain] || "#94a3b8"}15`,
                            color: CHAIN_COLORS[event.chain] || "#64748b",
                          }}
                        >
                          {CHAIN_LABELS[event.chain] || event.chain}
                        </span>
                      )}
                      <span className="text-sm text-slate-300 truncate">{event.message}</span>
                    </div>
                    <span className="text-xs text-slate-600 flex-shrink-0 ml-auto">
                      {formatRelative(event.created_at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-8 py-4">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between text-xs text-slate-600">
          <span>Flash Loan Liquidation Bot • Instadapp Fluid Protocol</span>
          <span>L2 Focused: Arbitrum • Base • Optimism • Polygon</span>
        </div>
      </footer>
    </div>
  );
}
