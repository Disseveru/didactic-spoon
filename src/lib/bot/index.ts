import { ethers } from "ethers";
import * as dotenv from "dotenv";
import { CHAIN_CONFIGS, BOT_CONFIG, PRIVATE_KEY } from "./config";
import { scanChainForOpportunities } from "./monitor";
import { executeLiquidation } from "./liquidator";
import { updateBotStatus, logBotEvent, getBotStats } from "../db";
import { botState } from "./state";

dotenv.config();

export interface BotStatus {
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

let cachedStatus: BotStatus | null = null;

async function getWalletInfo(): Promise<{
  address: string;
  balances: Record<string, string>;
}> {
  const privateKey = PRIVATE_KEY;
  if (!privateKey) {
    return { address: "Not configured", balances: {} };
  }

  const wallet = new ethers.Wallet(privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`);
  const balances: Record<string, string> = {};

  for (const [chainKey, config] of Object.entries(CHAIN_CONFIGS)) {
    if (!config.enabled) continue;
    try {
      const provider = new ethers.JsonRpcProvider(config.rpcUrl);
      const balance = await provider.getBalance(wallet.address);
      balances[chainKey] = ethers.formatEther(balance);
    } catch {
      balances[chainKey] = "0";
    }
  }

  return { address: wallet.address, balances };
}

export async function getBotStatus(): Promise<BotStatus> {
  const stats = getBotStats();
  const { address, balances } = await getWalletInfo();

  const enabledChains = Object.entries(CHAIN_CONFIGS)
    .filter(([, c]) => c.enabled)
    .map(([k]) => k);

  const liquidatorContracts: Record<string, string> = {};
  for (const [key, config] of Object.entries(CHAIN_CONFIGS)) {
    if (config.liquidatorAddress) {
      liquidatorContracts[key] = config.liquidatorAddress;
    }
  }

  cachedStatus = {
    running: botState.isRunning || stats.is_running === 1,
    walletAddress: address,
    walletBalances: balances,
    enabledChains,
    liquidatorContracts,
    config: {
      minProfitUsd: BOT_CONFIG.minProfitUsd,
      maxGasPriceGwei: BOT_CONFIG.maxGasPriceGwei,
      monitorIntervalMs: BOT_CONFIG.monitorIntervalMs,
    },
  };

  return cachedStatus;
}

async function runScanCycle(): Promise<void> {
  const privateKey = PRIVATE_KEY;
  if (!privateKey) {
    logBotEvent("ERROR", "PRIVATE_KEY not configured. Set it in your .env file or environment secrets.");
    return;
  }

  const formattedKey = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  const wallet = new ethers.Wallet(formattedKey);
  
  logBotEvent("SCAN", `Starting scan cycle | Wallet: ${wallet.address}`);

  // Scan all enabled chains in parallel
  const enabledChains = Object.entries(CHAIN_CONFIGS).filter(([, c]) => c.enabled);
  
  const scanPromises = enabledChains.map(async ([chainKey, config]) => {
    try {
      const opportunities = await scanChainForOpportunities(chainKey, config);
      
      if (opportunities.length === 0) {
        logBotEvent("SCAN", `No opportunities found on ${config.name}`, chainKey);
        return;
      }

      logBotEvent("SCAN", `Found ${opportunities.length} opportunities on ${config.name}`, chainKey);

      if (!config.liquidatorAddress) {
        logBotEvent(
          "WARN",
          `Liquidator not deployed on ${config.name}. Run: npm run deploy:${chainKey}`,
          chainKey
        );
        return;
      }

      const bestOpportunity = opportunities.sort((a, b) => b.profitEstimateUsd - a.profitEstimateUsd)[0];

      const provider = new ethers.JsonRpcProvider(config.rpcUrl);
      const signer = wallet.connect(provider);

      const feeData = await provider.getFeeData();
      const gasPriceGwei = parseFloat(
        ethers.formatUnits(feeData.gasPrice || 0n, "gwei")
      );

      if (gasPriceGwei > BOT_CONFIG.maxGasPriceGwei) {
        logBotEvent(
          "SKIP",
          `Gas price too high on ${config.name}: ${gasPriceGwei.toFixed(2)} gwei > ${BOT_CONFIG.maxGasPriceGwei} gwei max`,
          chainKey
        );
        return;
      }

      await executeLiquidation(bestOpportunity, config, signer);

    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logBotEvent("ERROR", `Chain scan failed for ${config.name}: ${msg}`, chainKey);
    }
  });

  await Promise.allSettled(scanPromises);
}

export async function startBot(): Promise<void> {
  if (botState.isRunning) {
    logBotEvent("INFO", "Bot is already running");
    return;
  }

  const privateKey = PRIVATE_KEY;
  if (!privateKey) {
    logBotEvent("ERROR", "Cannot start bot: No private key configured. Add PRIVATE_KEY or PHANTOM_PRIVATE_KEY to environment secrets.");
    updateBotStatus(false);
    return;
  }

  const wallet = new ethers.Wallet(
    privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`
  );
  
  botState.isRunning = true;
  updateBotStatus(true, wallet.address);
  
  logBotEvent("START", `🚀 Flash Loan Liquidation Bot started | Wallet: ${wallet.address}`);
  logBotEvent("CONFIG", `Config: MinProfit=$${BOT_CONFIG.minProfitUsd} | MaxGas=${BOT_CONFIG.maxGasPriceGwei}gwei | Interval=${BOT_CONFIG.monitorIntervalMs}ms`);

  const enabledChainNames = Object.entries(CHAIN_CONFIGS)
    .filter(([, c]) => c.enabled)
    .map(([, c]) => c.name)
    .join(", ");
  logBotEvent("CONFIG", `Monitoring chains: ${enabledChainNames}`);

  await runScanCycle();

  botState.scanInterval = setInterval(async () => {
    if (!botState.isRunning) return;
    try {
      await runScanCycle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logBotEvent("ERROR", `Scan cycle error: ${msg}`);
    }
  }, BOT_CONFIG.monitorIntervalMs);
}

export async function stopBot(): Promise<void> {
  if (!botState.isRunning) return;
  
  botState.isRunning = false;
  if (botState.scanInterval) {
    clearInterval(botState.scanInterval);
    botState.scanInterval = null;
  }
  
  updateBotStatus(false);
  logBotEvent("STOP", "🛑 Bot stopped");
}

// If running as standalone script
if (require.main === module) {
  startBot().catch(console.error);

  process.on("SIGINT", async () => {
    console.log("\nShutting down bot...");
    await stopBot();
    process.exit(0);
  });
}
