import { randomUUID } from "node:crypto";

import { L2_DEFAULTS } from "../config/chains.js";
import { env } from "../config/env.js";
import { LiquidationOpportunity, SupportedChainKey } from "./types.js";

const SAMPLE_DEBT_TOKENS = [
  "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", // USDC (Arbitrum)
  "0x4200000000000000000000000000000000000006", // WETH (OP/Base pseudo)
  "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", // USDC.e (Polygon)
];

const SAMPLE_COLLATERAL_TOKENS = [
  "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", // WETH (Arbitrum)
  "0x4200000000000000000000000000000000000042", // OP
  "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", // WETH (Polygon)
];

export class OpportunityScanner {
  scan(chain?: SupportedChainKey, limit = 8): LiquidationOpportunity[] {
    const chains = chain ? [chain] : L2_DEFAULTS;
    const opportunities: LiquidationOpportunity[] = [];

    for (const chainKey of chains) {
      for (let i = 0; i < Math.max(1, Math.floor(limit / chains.length)); i += 1) {
        const expectedProfitUsd = Number((Math.random() * 80 + 3).toFixed(2));
        if (expectedProfitUsd < env.MIN_PROFIT_USD) {
          continue;
        }

        const debtToCoverWei = ((1_000_000n + BigInt(i * 50_000)) * 1_000_000_000_000n).toString();

        opportunities.push({
          id: randomUUID(),
          source: "simulated",
          chain: chainKey,
          protocol: "aave-v3",
          borrower: `0x${randomUUID().replaceAll("-", "").slice(0, 40)}`,
          debtToken: SAMPLE_DEBT_TOKENS[i % SAMPLE_DEBT_TOKENS.length],
          collateralToken: SAMPLE_COLLATERAL_TOKENS[i % SAMPLE_COLLATERAL_TOKENS.length],
          debtToCoverWei,
          expectedProfitUsd,
          healthFactor: Number((0.86 + Math.random() * 0.13).toFixed(4)),
          detectedAt: new Date().toISOString(),
        });
      }
    }

    return opportunities.sort((a, b) => b.expectedProfitUsd - a.expectedProfitUsd).slice(0, limit);
  }
}
