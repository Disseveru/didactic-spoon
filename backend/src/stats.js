/**
 * In-memory stats for liquidation tracking
 * Profits and history - can be extended with DB
 */
const stats = {
  totalLiquidations: 0,
  totalProfitWei: "0",
  liquidations: [],
  startTime: Date.now(),
};

export function recordLiquidation(txHash, chain, profitWei = "0") {
  stats.totalLiquidations += 1;
  stats.totalProfitWei = (
    BigInt(stats.totalProfitWei) + BigInt(profitWei)
  ).toString();
  stats.liquidations.push({
    txHash,
    chain,
    profitWei,
    timestamp: new Date().toISOString(),
  });
}

export function getStats() {
  return {
    ...stats,
    uptime: Date.now() - stats.startTime,
  };
}
