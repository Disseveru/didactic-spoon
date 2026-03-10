import { SupportedChainKey } from "../core/types.js";

export interface ChainConfig {
  key: SupportedChainKey;
  chainId: 42161 | 10 | 137 | 8453;
  name: string;
  rpcEnvKey: string;
  flashloanConnector: "INSTAPOOL-C";
  flashloanRoute: number;
  nativeSymbol: string;
}

// Instadapp currently exposes INSTAPOOL-C across these L2 networks.
export const CHAIN_CONFIGS: Record<SupportedChainKey, ChainConfig> = {
  arbitrum: {
    key: "arbitrum",
    chainId: 42161,
    name: "Arbitrum",
    rpcEnvKey: "RPC_ARBITRUM",
    flashloanConnector: "INSTAPOOL-C",
    flashloanRoute: 1,
    nativeSymbol: "ETH",
  },
  optimism: {
    key: "optimism",
    chainId: 10,
    name: "Optimism",
    rpcEnvKey: "RPC_OPTIMISM",
    flashloanConnector: "INSTAPOOL-C",
    flashloanRoute: 1,
    nativeSymbol: "ETH",
  },
  polygon: {
    key: "polygon",
    chainId: 137,
    name: "Polygon",
    rpcEnvKey: "RPC_POLYGON",
    flashloanConnector: "INSTAPOOL-C",
    flashloanRoute: 1,
    nativeSymbol: "MATIC",
  },
  base: {
    key: "base",
    chainId: 8453,
    name: "Base",
    rpcEnvKey: "RPC_BASE",
    flashloanConnector: "INSTAPOOL-C",
    flashloanRoute: 1,
    nativeSymbol: "ETH",
  },
};

export const L2_DEFAULTS: SupportedChainKey[] = ["arbitrum", "optimism", "base", "polygon"];
