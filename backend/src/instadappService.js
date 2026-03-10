/**
 * Instadapp SDK integration for DSA (DeFi Smart Account) and Flash Loan aggregator
 * Uses dsa-connect for wallet management and optional flash loan routing
 * @see https://docs.instadapp.io
 *
 * Our bot uses Aave's native flash loans (0.05% fee) for simplicity.
 * Instadapp's aggregator can provide alternative routes on some chains.
 */
import { CHAINS, INSTADAPP_AGGREGATOR } from "./config.js";

/**
 * Get available flash loan routes from Instadapp aggregator
 * Routes vary by chain - L2s have Balancer/Uniswap routes
 */
export const FLASH_LOAN_ROUTES = {
  arbitrum: {
    5: "Balancer",
    8: "Uniswap",
  },
  optimism: {
    8: "Uniswap",
  },
  polygon: {
    1: "Aave",
    5: "Balancer",
    8: "Uniswap",
  },
};

/**
 * Instadapp aggregator contract addresses for reference
 */
export function getAggregatorAddress(chain) {
  return INSTADAPP_AGGREGATOR[chain] || null;
}
