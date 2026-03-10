/**
 * Chain configuration for L2-focused liquidation bot
 * Gas fees are significantly lower on L2s vs Ethereum mainnet
 */
export const CHAINS = {
  arbitrum: {
    chainId: 42161,
    name: "Arbitrum One",
    rpcUrl: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    liquidationContract: process.env.LIQUIDATION_CONTRACT_ARBITRUM,
    aavePool: "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
    aaveDataProvider: "0x69FA688f1Dc47d4B5d8029D5a35FB7a548310654",
  },
  optimism: {
    chainId: 10,
    name: "Optimism",
    rpcUrl: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    liquidationContract: process.env.LIQUIDATION_CONTRACT_OPTIMISM,
    aavePool: "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
    aaveDataProvider: "0x2d8A3C5677189723C4cB8873CfC9C8976FDF38Ac",
  },
  polygon: {
    chainId: 137,
    name: "Polygon",
    rpcUrl: process.env.POLYGON_RPC_URL || "https://polygon-rpc.com",
    liquidationContract: process.env.LIQUIDATION_CONTRACT_POLYGON,
    aavePool: "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
    aaveDataProvider: "0x69FA688f1Dc47d4B5d8029D5a35FB7a548310654",
  },
  base: {
    chainId: 8453,
    name: "Base",
    rpcUrl: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    liquidationContract: process.env.LIQUIDATION_CONTRACT_BASE,
    aavePool: "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    aaveDataProvider: "0x2d8A3C5677189723C4cB8873CfC9C8976FDF38Ac",
  },
};

// Instadapp Flash Aggregator addresses (for optional DSA integration)
export const INSTADAPP_AGGREGATOR = {
  arbitrum: "0x1f882522DF99820dF8e586b6df8bAae2b91a782d",
  optimism: "0x84E6b05A089d5677A702cF61dc14335b4bE5b282",
  polygon: "0xB2A7F20D10A006B0bEA86Ce42F2524Fde5D6a0F4",
};
