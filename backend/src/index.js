import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, "../../.env") });
import express from "express";
import cors from "cors";
import {
  executeLiquidation,
  getWalletAddress,
  getWalletBalance,
} from "./liquidationService.js";
import { checkUserPosition } from "./aaveService.js";
import { getStats, recordLiquidation } from "./stats.js";
import { CHAINS } from "./config.js";

const app = express();
const PORT = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// Wallet info - for UI to display connected wallet address
app.get("/api/wallet", (req, res) => {
  const address = getWalletAddress();
  res.json({
    address: address || null,
    hasKey: !!process.env.WALLET_PRIVATE_KEY,
  });
});

// Wallet balance on a chain
app.get("/api/balance/:chain", async (req, res) => {
  try {
    const balance = await getWalletBalance(req.params.chain);
    res.json(balance || { eth: "0", wei: "0" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Liquidation stats
app.get("/api/stats", (req, res) => {
  res.json(getStats());
});

// Check user position (health factor, liquidatable?)
app.get("/api/position/:chain/:address", async (req, res) => {
  try {
    const data = await checkUserPosition(
      req.params.chain,
      req.params.address
    );
    res.json(data || { error: "No position or chain not supported" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Chain config (for UI)
app.get("/api/chains", (req, res) => {
  const chainList = Object.entries(CHAINS).map(([id, cfg]) => ({
    id,
    name: cfg.name,
    chainId: cfg.chainId,
    hasContract: !!cfg.liquidationContract,
  }));
  res.json(chainList);
});

// Execute liquidation
app.post("/api/liquidate", async (req, res) => {
  try {
    const {
      chain = "arbitrum",
      collateralAsset,
      debtAsset,
      user,
      debtToCover,
      receiveAToken,
      swapTarget,
      swapData,
    } = req.body;

    if (!collateralAsset || !debtAsset || !user || !debtToCover) {
      return res.status(400).json({
        error: "Missing required fields: collateralAsset, debtAsset, user, debtToCover",
      });
    }

    const result = await executeLiquidation({
      chain,
      collateralAsset,
      debtAsset,
      user,
      debtToCover,
      receiveAToken,
      swapTarget,
      swapData,
    });

    recordLiquidation(result.txHash, chain);
    res.json(result);
  } catch (e) {
    console.error("Liquidation error:", e);
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 Flash Loan Liquidation Bot API running on http://localhost:${PORT}`);
  const addr = getWalletAddress();
  console.log(`📬 Wallet: ${addr || "(no WALLET_PRIVATE_KEY set)"}`);
  console.log(`\nFocus: L2 chains (Arbitrum, Optimism, Polygon) - low gas fees`);
  console.log(`Add WALLET_PRIVATE_KEY to .env for automated liquidations\n`);
});
