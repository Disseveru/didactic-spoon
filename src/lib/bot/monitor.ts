import { ethers } from "ethers";
import {
  ChainConfig,
  VAULT_LIQUIDATION_RESOLVER_ABI,
  VAULT_RESOLVER_ABI,
  ERC20_ABI,
  BOT_CONFIG,
  ETH_ADDR,
} from "./config";
import { logBotEvent, recordOpportunity, updateLastScan } from "../db";

export interface LiquidationOpportunity {
  chain: string;
  chainId: number;
  vault: string;
  debtToken: string;
  debtTokenSymbol: string;
  collateralToken: string;
  collateralTokenSymbol: string;
  debtAmount: bigint;
  collateralAmount: bigint;
  ratio: bigint;
  withAbsorb: boolean;
  profitEstimateUsd: number;
  liquidationPenaltyBps: number;
}

interface TokenInfo {
  symbol: string;
  decimals: number;
  priceUsd: number;
}

const tokenCache = new Map<string, TokenInfo>();
const priceCache = new Map<string, { price: number; timestamp: number }>();

async function getTokenInfo(
  tokenAddress: string,
  provider: ethers.Provider
): Promise<TokenInfo> {
  const cacheKey = tokenAddress.toLowerCase();
  if (tokenCache.has(cacheKey)) return tokenCache.get(cacheKey)!;

  if (tokenAddress.toLowerCase() === ETH_ADDR.toLowerCase()) {
    const info = { symbol: "ETH", decimals: 18, priceUsd: await getTokenPriceUsd("ETH") };
    tokenCache.set(cacheKey, info);
    return info;
  }

  const contract = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
  const [symbol, decimals] = await Promise.all([
    contract.symbol().catch(() => "UNKNOWN"),
    contract.decimals().catch(() => 18),
  ]);
  const priceUsd = await getTokenPriceUsd(symbol);
  const info = { symbol, decimals: Number(decimals), priceUsd };
  tokenCache.set(cacheKey, info);
  return info;
}

async function getTokenPriceUsd(symbol: string): Promise<number> {
  const normalizedSymbol = symbol.toUpperCase().replace("WETH", "ETH").replace("WBTC", "BTC").replace("WMATIC", "MATIC");
  const cacheKey = normalizedSymbol;
  const cached = priceCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < 60000) {
    return cached.price;
  }

  try {
    const coinIds: Record<string, string> = {
      ETH: "ethereum",
      BTC: "bitcoin",
      USDC: "usd-coin",
      USDT: "tether",
      DAI: "dai",
      MATIC: "matic-network",
      ARB: "arbitrum",
      OP: "optimism",
      STETH: "staked-ether",
      CBETH: "coinbase-wrapped-staked-eth",
      RETH: "rocket-pool-eth",
      WSTETH: "wrapped-steth",
      FLUID: "fluid",
    };

    const coinId = coinIds[normalizedSymbol];
    if (!coinId) return 0;

    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`,
      { signal: AbortSignal.timeout(5000) }
    );
    const data = await res.json() as Record<string, { usd: number }>;
    const price = data[coinId]?.usd || 0;
    priceCache.set(cacheKey, { price, timestamp: Date.now() });
    return price;
  } catch {
    return priceCache.get(cacheKey)?.price || 0;
  }
}

export async function scanChainForOpportunities(
  chainKey: string,
  config: ChainConfig
): Promise<LiquidationOpportunity[]> {
  const opportunities: LiquidationOpportunity[] = [];

  const provider = new ethers.JsonRpcProvider(config.rpcUrl);

  try {
    // Get all vault addresses from VaultResolver
    const vaultResolver = new ethers.Contract(
      config.vaultResolver,
      VAULT_RESOLVER_ABI,
      provider
    );

    let vaultAddresses: string[] = [];
    try {
      vaultAddresses = await vaultResolver.getAllVaultsAddresses();
    } catch (err) {
      logBotEvent("WARN", `Could not get vault addresses on ${config.name}: ${err}`, chainKey);
      return [];
    }

    if (vaultAddresses.length === 0) {
      logBotEvent("INFO", `No vaults found on ${config.name}`, chainKey);
      return [];
    }

    logBotEvent("SCAN", `Scanning ${vaultAddresses.length} vaults on ${config.name}`, chainKey);

    // Get liquidation data from VaultLiquidationResolver
    const liquidationResolver = new ethers.Contract(
      config.vaultLiquidationResolver,
      VAULT_LIQUIDATION_RESOLVER_ABI,
      provider
    );

    type SwapEntry = {
      path: { protocol: string; tokenIn: string; tokenOut: string };
      data: { inAmt: bigint; outAmt: bigint; withAbsorb: boolean; ratio: bigint };
    };

    // Use callStatic to query non-view functions
    const [swapsWithoutAbsorb, swapsWithAbsorb] = await provider.call({
      to: config.vaultLiquidationResolver,
      data: liquidationResolver.interface.encodeFunctionData(
        "getVaultsSwapData",
        [vaultAddresses]
      ),
    }).then((result): [SwapEntry[], SwapEntry[]] => {
      if (!result || result === "0x") return [[], []];
      const decoded = liquidationResolver.interface.decodeFunctionResult(
        "getVaultsSwapData",
        result
      ) as unknown as [SwapEntry[], SwapEntry[]];
      return decoded;
    }).catch((): [SwapEntry[], SwapEntry[]] => [[], []]);

    // Combine both absorb and non-absorb opportunities
    const allSwaps = [
      ...swapsWithoutAbsorb.map((s, i) => ({ ...s, vault: vaultAddresses[i], useAbsorb: false })),
      ...swapsWithAbsorb.map((s, i) => ({ ...s, vault: vaultAddresses[i], useAbsorb: true })),
    ];

    for (const swap of allSwaps) {
      if (!swap.vault || !swap.data || swap.data.inAmt === 0n) continue;

      const debtAmount = swap.data.inAmt;
      const collateralAmount = swap.data.outAmt;
      const ratio = swap.data.ratio;

      if (debtAmount === 0n || collateralAmount === 0n) continue;

      // Get token info
      const [debtInfo, colInfo] = await Promise.all([
        getTokenInfo(swap.path.tokenIn, provider),
        getTokenInfo(swap.path.tokenOut, provider),
      ]);

      // Calculate amounts in USD
      const debtAmountNorm = Number(ethers.formatUnits(debtAmount, debtInfo.decimals));
      const colAmountNorm = Number(ethers.formatUnits(collateralAmount, colInfo.decimals));
      const debtUsd = debtAmountNorm * debtInfo.priceUsd;
      const colUsd = colAmountNorm * colInfo.priceUsd;

      // Check minimum liquidation size
      if (debtUsd < BOT_CONFIG.minLiquidationUsd) continue;

      // Estimate profit (collateral USD - debt USD - flash loan fee - swap slippage)
      const flashLoanFeeUsd = debtUsd * (BOT_CONFIG.flashLoanFeeBps / 10000);
      const swapSlippageUsd = colUsd * (BOT_CONFIG.swapSlippageBps / 10000);
      const profitEstimateUsd = colUsd - debtUsd - flashLoanFeeUsd - swapSlippageUsd;

      if (profitEstimateUsd < BOT_CONFIG.minProfitUsd) continue;

      const liquidationPenaltyBps = Math.round(((colUsd / debtUsd) - 1) * 10000);

      const opportunity: LiquidationOpportunity = {
        chain: chainKey,
        chainId: config.chainId,
        vault: swap.vault,
        debtToken: swap.path.tokenIn,
        debtTokenSymbol: debtInfo.symbol,
        collateralToken: swap.path.tokenOut,
        collateralTokenSymbol: colInfo.symbol,
        debtAmount,
        collateralAmount,
        ratio,
        withAbsorb: swap.useAbsorb,
        profitEstimateUsd,
        liquidationPenaltyBps,
      };

      opportunities.push(opportunity);

      // Record opportunity in DB
      recordOpportunity({
        chain: chainKey,
        vault_address: swap.vault,
        debt_token: swap.path.tokenIn,
        collateral_token: swap.path.tokenOut,
        debt_amount: debtAmount.toString(),
        collateral_amount: collateralAmount.toString(),
        profit_estimate_usd: profitEstimateUsd,
      });

      logBotEvent(
        "OPPORTUNITY",
        `Found opportunity on ${config.name}: ${debtInfo.symbol} -> ${colInfo.symbol} | Vault: ${swap.vault.slice(0, 8)}... | Est. Profit: $${profitEstimateUsd.toFixed(2)}`,
        chainKey,
        { vault: swap.vault, profitUsd: profitEstimateUsd, debtUsd, colUsd }
      );
    }

  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logBotEvent("ERROR", `Scan error on ${config.name}: ${msg}`, chainKey);
  }

  updateLastScan();
  return opportunities;
}
