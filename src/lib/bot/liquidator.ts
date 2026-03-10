import { ethers } from "ethers";
import {
  ChainConfig,
  FLASH_LIQUIDATOR_ABI,
  ERC20_ABI,
  BOT_CONFIG,
  ETH_ADDR,
  UNISWAP_FEES,
} from "./config";
import { LiquidationOpportunity } from "./monitor";
import { insertLiquidation, logBotEvent } from "../db";

// Uniswap V3 pool fee mappings for common pairs
const POOL_FEE_MAP: Record<string, number> = {
  "ETH-USDC": UNISWAP_FEES.LOW,
  "WETH-USDC": UNISWAP_FEES.LOW,
  "ETH-USDT": UNISWAP_FEES.LOW,
  "WETH-USDT": UNISWAP_FEES.LOW,
  "USDC-USDT": UNISWAP_FEES.LOWEST,
  "ETH-DAI": UNISWAP_FEES.MEDIUM,
  "WETH-DAI": UNISWAP_FEES.MEDIUM,
  "BTC-USDC": UNISWAP_FEES.LOW,
  "WBTC-USDC": UNISWAP_FEES.LOW,
  "ETH-WBTC": UNISWAP_FEES.MEDIUM,
  "WETH-WBTC": UNISWAP_FEES.MEDIUM,
  "STETH-ETH": UNISWAP_FEES.LOWEST,
  "WSTETH-ETH": UNISWAP_FEES.LOWEST,
  "CBETH-ETH": UNISWAP_FEES.LOWEST,
  "RETH-ETH": UNISWAP_FEES.MEDIUM,
};

function getPoolFee(tokenInSymbol: string, tokenOutSymbol: string): number {
  const key1 = `${tokenInSymbol}-${tokenOutSymbol}`;
  const key2 = `${tokenOutSymbol}-${tokenInSymbol}`;
  return POOL_FEE_MAP[key1] || POOL_FEE_MAP[key2] || UNISWAP_FEES.MEDIUM;
}

export async function executeLiquidation(
  opportunity: LiquidationOpportunity,
  config: ChainConfig,
  signer: ethers.Wallet
): Promise<{ success: boolean; txHash?: string; profit?: bigint; error?: string }> {
  
  if (!config.liquidatorAddress) {
    const msg = `No liquidator contract deployed on ${config.name}`;
    logBotEvent("ERROR", msg, opportunity.chain);
    return { success: false, error: msg };
  }

  logBotEvent(
    "EXECUTE",
    `Attempting liquidation: ${opportunity.debtTokenSymbol} -> ${opportunity.collateralTokenSymbol} on ${config.name} | Vault: ${opportunity.vault}`,
    opportunity.chain
  );

  const liquidator = new ethers.Contract(
    config.liquidatorAddress,
    FLASH_LIQUIDATOR_ABI,
    signer
  );

  // Determine swap configuration
  const poolFee = getPoolFee(opportunity.collateralTokenSymbol, opportunity.debtTokenSymbol);
  const useMultiHop = false; // Start with direct swaps; multi-hop can be added per pair

  // Calculate minimum collateral per unit of debt (with slippage tolerance)
  // ratio = outAmt / inAmt scaled by 1e27
  // colPerUnitDebt = collateral per 1 debt unit in 1e18
  const slippageFactor = BigInt(10000 - BOT_CONFIG.swapSlippageBps);
  const colPerUnitDebt = (opportunity.collateralAmount * BigInt(1e18) * slippageFactor) / 
                          (opportunity.debtAmount * 10000n);

  // Minimum profit in debt token (0.01 debt token as minimum)
  const debtContract = new ethers.Contract(opportunity.debtToken, ERC20_ABI, signer.provider!);
  const debtDecimals = opportunity.debtToken.toLowerCase() === ETH_ADDR.toLowerCase()
    ? 18
    : Number(await debtContract.decimals().catch(() => 18));
  const minProfitAmount = ethers.parseUnits("0.01", debtDecimals);

  const params = {
    vault: opportunity.vault,
    debtToken: opportunity.debtToken,
    collateralToken: opportunity.collateralToken,
    debtAmt: opportunity.debtAmount,
    colPerUnitDebt,
    absorb: opportunity.withAbsorb,
    route: 1n, // Route 1 = Aave V3 (most common, lowest fee)
    useMultiHop,
    swapPath: "0x",
    poolFee,
    minProfit: minProfitAmount,
  };

  try {
    // Estimate gas first
    const gasEstimate = await liquidator.executeLiquidation.estimateGas(params).catch(() => 500000n);
    const gasPrice = await signer.provider!.getFeeData();
    const effectiveGasPrice = gasPrice.gasPrice || ethers.parseUnits("0.1", "gwei");

    // Check if gas cost is acceptable
    const gasCostWei = gasEstimate * effectiveGasPrice;
    const gasCostEth = parseFloat(ethers.formatEther(gasCostWei));

    logBotEvent(
      "GAS",
      `Estimated gas: ${gasEstimate} units @ ${ethers.formatUnits(effectiveGasPrice, "gwei")} gwei = ${gasCostEth.toFixed(6)} ETH`,
      opportunity.chain
    );

    // Execute the liquidation
    const tx = await liquidator.executeLiquidation(params, {
      gasLimit: (gasEstimate * 120n) / 100n, // 20% buffer
      maxFeePerGas: effectiveGasPrice,
    });

    logBotEvent(
      "TX_SENT",
      `Transaction sent: ${tx.hash}`,
      opportunity.chain,
      { txHash: tx.hash }
    );

    const receipt = await tx.wait(1);

    if (!receipt || receipt.status !== 1) {
      const msg = "Transaction reverted";
      logBotEvent("ERROR", `${msg}: ${tx.hash}`, opportunity.chain);
      
      insertLiquidation({
        tx_hash: tx.hash,
        chain: opportunity.chain,
        chain_id: opportunity.chainId,
        vault_address: opportunity.vault,
        debt_token: opportunity.debtToken,
        debt_token_symbol: opportunity.debtTokenSymbol,
        collateral_token: opportunity.collateralToken,
        collateral_token_symbol: opportunity.collateralTokenSymbol,
        debt_liquidated: opportunity.debtAmount.toString(),
        collateral_received: "0",
        profit: "0",
        status: "failed",
        error_message: msg,
        executed_at: Math.floor(Date.now() / 1000),
        block_number: receipt?.blockNumber,
      });

      return { success: false, txHash: tx.hash, error: msg };
    }

    // Parse LiquidationExecuted event
    const liquidatorInterface = new ethers.Interface(FLASH_LIQUIDATOR_ABI);
    let profit = 0n;
    let debtLiquidated = opportunity.debtAmount;
    let collateralReceived = opportunity.collateralAmount;

    for (const log of receipt.logs) {
      try {
        const parsed = liquidatorInterface.parseLog({
          topics: [...log.topics],
          data: log.data,
        });
        if (parsed?.name === "LiquidationExecuted") {
          debtLiquidated = parsed.args.debtLiquidated;
          collateralReceived = parsed.args.collateralReceived;
          profit = parsed.args.profit;
          break;
        }
      } catch {}
    }

    const gasUsed = receipt.gasUsed;
    const actualGasPrice = receipt.gasPrice || effectiveGasPrice;
    const gasCostWeiActual = gasUsed * actualGasPrice;

    // Calculate USD values
    const profitFormatted = parseFloat(ethers.formatUnits(profit, debtDecimals));
    const gasCostEthActual = parseFloat(ethers.formatEther(gasCostWeiActual));
    const profitUsd = profitFormatted; // This would need ETH price for full calculation
    const gasCostUsd = gasCostEthActual * 2000; // Approximate ETH price

    logBotEvent(
      "SUCCESS",
      `✅ Liquidation successful! Profit: ${profitFormatted.toFixed(6)} ${opportunity.debtTokenSymbol} | TX: ${tx.hash}`,
      opportunity.chain,
      { txHash: tx.hash, profit: profit.toString(), gasUsed: gasUsed.toString() }
    );

    insertLiquidation({
      tx_hash: tx.hash,
      chain: opportunity.chain,
      chain_id: opportunity.chainId,
      vault_address: opportunity.vault,
      debt_token: opportunity.debtToken,
      debt_token_symbol: opportunity.debtTokenSymbol,
      collateral_token: opportunity.collateralToken,
      collateral_token_symbol: opportunity.collateralTokenSymbol,
      debt_liquidated: debtLiquidated.toString(),
      collateral_received: collateralReceived.toString(),
      profit: profit.toString(),
      profit_usd: profitUsd,
      gas_used: gasUsed.toString(),
      gas_price: actualGasPrice.toString(),
      gas_cost_usd: gasCostUsd,
      net_profit_usd: profitUsd - gasCostUsd,
      status: "success",
      executed_at: Math.floor(Date.now() / 1000),
      block_number: receipt.blockNumber,
    });

    return { success: true, txHash: tx.hash, profit };

  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const shortMsg = msg.slice(0, 200);
    
    logBotEvent("ERROR", `Liquidation failed: ${shortMsg}`, opportunity.chain);

    insertLiquidation({
      tx_hash: `failed_${Date.now()}`,
      chain: opportunity.chain,
      chain_id: opportunity.chainId,
      vault_address: opportunity.vault,
      debt_token: opportunity.debtToken,
      debt_token_symbol: opportunity.debtTokenSymbol,
      collateral_token: opportunity.collateralToken,
      collateral_token_symbol: opportunity.collateralTokenSymbol,
      debt_liquidated: opportunity.debtAmount.toString(),
      collateral_received: "0",
      profit: "0",
      status: "failed",
      error_message: shortMsg,
      executed_at: Math.floor(Date.now() / 1000),
    });

    return { success: false, error: shortMsg };
  }
}
