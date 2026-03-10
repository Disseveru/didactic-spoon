import * as dotenv from "dotenv";
dotenv.config();

// Support multiple common private key variable names
function resolvePrivateKey(): string | undefined {
  return (
    process.env.PRIVATE_KEY ||
    process.env.PHANTOM_PRIVATE_KEY ||
    process.env.EVM_PRIVATE_KEY ||
    process.env.BOT_PRIVATE_KEY ||
    process.env.WALLET_PRIVATE_KEY ||
    undefined
  );
}

// Export for use in other modules
export const PRIVATE_KEY = resolvePrivateKey();

export const ETH_ADDR = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";

export interface ChainConfig {
  chainId: number;
  name: string;
  shortName: string;
  rpcUrl: string;
  flashLoanAggregator: string;
  flashLoanResolver: string;
  liquidityResolver: string;
  vaultResolver: string;
  vaultT1Resolver: string;
  vaultLiquidationResolver: string;
  uniswapV3Router: string;
  weth: string;
  usdc: string;
  liquidatorAddress: string;
  nativeCurrency: string;
  blockExplorer: string;
  enabled: boolean;
}

export const CHAIN_CONFIGS: Record<string, ChainConfig> = {
  arbitrum: {
    chainId: 42161,
    name: "Arbitrum One",
    shortName: "ARB",
    rpcUrl: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    // Instadapp Flash Loan Aggregator
    flashLoanAggregator: "0x1f882522DF99820dF8e586b6df8bAae2b91a782d",
    // Instadapp InstaFlashResolver (for getBestRoutes)
    flashLoanResolver: "0xC7a5E9a54d534eaA5B40C0F6efDB7E86A48B1b79",
    // Fluid Protocol addresses (same across all chains)
    liquidityResolver: "0xca13A15de31235A37134B4717021C35A3CF25C60",
    vaultResolver: "0xA5C3E16523eeeDDcC34706b0E6bE88b4c6EA95cC",
    vaultT1Resolver: "0xB21C67DD518F6d31257d3A4F12B0A6344885b268",
    vaultLiquidationResolver: "0xd8d1a39b1Fe519113b6D8e1E82Dc92aedaD40948",
    // Uniswap V3 Router (SwapRouter02)
    uniswapV3Router: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    weth: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    liquidatorAddress: process.env.LIQUIDATOR_ADDRESS_ARBITRUM || "",
    nativeCurrency: "ETH",
    blockExplorer: "https://arbiscan.io",
    enabled: (process.env.ENABLED_CHAINS || "arbitrum,base").includes("arbitrum"),
  },
  base: {
    chainId: 8453,
    name: "Base",
    shortName: "BASE",
    rpcUrl: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    flashLoanAggregator: "0x619Ad2D02dBeE6ebA3CDbDA3F98430410e892882",
    flashLoanResolver: "0xC7a5E9a54d534eaA5B40C0F6efDB7E86A48B1b79",
    liquidityResolver: "0xca13A15de31235A37134B4717021C35A3CF25C60",
    vaultResolver: "0xA5C3E16523eeeDDcC34706b0E6bE88b4c6EA95cC",
    vaultT1Resolver: "0xB21C67DD518F6d31257d3A4F12B0A6344885b268",
    vaultLiquidationResolver: "0xd8d1a39b1Fe519113b6D8e1E82Dc92aedaD40948",
    uniswapV3Router: "0x2626664c2603336E57B271c5C0b26F421741e481",
    weth: "0x4200000000000000000000000000000000000006",
    usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    liquidatorAddress: process.env.LIQUIDATOR_ADDRESS_BASE || "",
    nativeCurrency: "ETH",
    blockExplorer: "https://basescan.org",
    enabled: (process.env.ENABLED_CHAINS || "arbitrum,base").includes("base"),
  },
  optimism: {
    chainId: 10,
    name: "Optimism",
    shortName: "OP",
    rpcUrl: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    flashLoanAggregator: "0x84E6b05A089d5677A702cF61dc14335b4bE5b282",
    flashLoanResolver: "0xC7a5E9a54d534eaA5B40C0F6efDB7E86A48B1b79",
    liquidityResolver: "0xca13A15de31235A37134B4717021C35A3CF25C60",
    vaultResolver: "0xA5C3E16523eeeDDcC34706b0E6bE88b4c6EA95cC",
    vaultT1Resolver: "0xB21C67DD518F6d31257d3A4F12B0A6344885b268",
    vaultLiquidationResolver: "0xd8d1a39b1Fe519113b6D8e1E82Dc92aedaD40948",
    uniswapV3Router: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    weth: "0x4200000000000000000000000000000000000006",
    usdc: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    liquidatorAddress: process.env.LIQUIDATOR_ADDRESS_OPTIMISM || "",
    nativeCurrency: "ETH",
    blockExplorer: "https://optimistic.etherscan.io",
    enabled: (process.env.ENABLED_CHAINS || "arbitrum,base").includes("optimism"),
  },
  polygon: {
    chainId: 137,
    name: "Polygon",
    shortName: "MATIC",
    rpcUrl: process.env.POLYGON_RPC_URL || "https://polygon-rpc.com",
    flashLoanAggregator: "0xB2A7F20D10A006B0bEA86Ce42F2524Fde5D6a0F4",
    flashLoanResolver: "0xC7a5E9a54d534eaA5B40C0F6efDB7E86A48B1b79",
    liquidityResolver: "0xca13A15de31235A37134B4717021C35A3CF25C60",
    vaultResolver: "0xA5C3E16523eeeDDcC34706b0E6bE88b4c6EA95cC",
    vaultT1Resolver: "0xB21C67DD518F6d31257d3A4F12B0A6344885b268",
    vaultLiquidationResolver: "0xd8d1a39b1Fe519113b6D8e1E82Dc92aedaD40948",
    uniswapV3Router: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    weth: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
    usdc: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
    liquidatorAddress: process.env.LIQUIDATOR_ADDRESS_POLYGON || "",
    nativeCurrency: "MATIC",
    blockExplorer: "https://polygonscan.com",
    enabled: (process.env.ENABLED_CHAINS || "arbitrum,base").includes("polygon"),
  },
};

export const BOT_CONFIG = {
  minProfitUsd: parseFloat(process.env.MIN_PROFIT_USD || "5"),
  maxGasPriceGwei: parseFloat(process.env.MAX_GAS_PRICE_GWEI || "10"),
  monitorIntervalMs: parseInt(process.env.MONITOR_INTERVAL_MS || "15000"),
  flashLoanFeeBps: 9, // 0.09% typical Instadapp fee
  swapSlippageBps: 50, // 0.5% slippage tolerance
  minLiquidationUsd: 100, // Minimum liquidation size to attempt
};

// ABIs - Fluid VaultLiquidationResolver
export const VAULT_LIQUIDATION_RESOLVER_ABI = [
  "function getAllSwapPaths() external view returns (tuple(address protocol, address tokenIn, address tokenOut)[])",
  "function getSwapPaths(address tokenIn, address tokenOut) external view returns (tuple(address protocol, address tokenIn, address tokenOut)[])",
  "function getAllVaultsSwapData() external view returns (tuple(tuple(address protocol, address tokenIn, address tokenOut) path, tuple(uint256 inAmt, uint256 outAmt, bool withAbsorb, uint256 ratio) data)[])",
  "function getVaultSwapData(address vault_) external returns (tuple(tuple(address protocol, address tokenIn, address tokenOut) path, tuple(uint256 inAmt, uint256 outAmt, bool withAbsorb, uint256 ratio) data) swapWithoutAbsorb_, tuple(tuple(address protocol, address tokenIn, address tokenOut) path, tuple(uint256 inAmt, uint256 outAmt, bool withAbsorb, uint256 ratio) data) swapWithAbsorb_)",
  "function getVaultsSwapData(address[] memory vaults_) external returns (tuple(tuple(address protocol, address tokenIn, address tokenOut) path, tuple(uint256 inAmt, uint256 outAmt, bool withAbsorb, uint256 ratio) data)[] swapsWithoutAbsorb_, tuple(tuple(address protocol, address tokenIn, address tokenOut) path, tuple(uint256 inAmt, uint256 outAmt, bool withAbsorb, uint256 ratio) data)[] swapsWithAbsorb_)",
];

// ABI - Fluid VaultResolver (to get all vaults)
export const VAULT_RESOLVER_ABI = [
  "function getAllVaultsAddresses() external view returns (address[] memory vaults_)",
];

// ABI - Fluid VaultT1Resolver (to get vault details)
export const VAULT_T1_RESOLVER_ABI = [
  "function getVaultEntireData(address vault_) external view returns (tuple(address vault, tuple(address supply, address borrow) constantVariables, tuple(uint256 supplyRate, uint256 borrowRate, uint256 revenueRate) rates, tuple(address oracle, uint256 oraclePriceOperate, uint256 oraclePriceLiquidate, uint256 collateralFactor, uint256 liquidationThreshold, uint256 liquidationMaxLimit, uint256 withdrawalGap, uint256 liquidationPenalty, uint256 borrowFee, address guardian, uint256 vaultFee, address feeRecipient) configs, tuple(uint256 lastStoredLiquiditySupplyExchangePrice, uint256 lastStoredLiquidityBorrowExchangePrice, uint256 lastStoredVaultSupplyExchangePrice, uint256 lastStoredVaultBorrowExchangePrice, uint256 liquiditySupplyExchangePrice, uint256 liquidityBorrowExchangePrice, uint256 vaultSupplyExchangePrice, uint256 vaultBorrowExchangePrice, uint256 supplyRatioWithInterest, uint256 borrowRatioWithInterest) exchangePrices, tuple(uint256 withdrawalLimit, uint256 withdrawableUntilLimit, uint256 withdrawable, uint256 borrowLimit, uint256 borrowableUntilLimit, uint256 borrowable, uint256 borrowLimitUtilization, uint256 totalSupply, uint256 totalBorrow, uint256 absorbedSupply, uint256 absorbedBorrow) totalSupplyAndBorrow, tuple(uint256 topTick, uint256 currentBranch, uint256 totalBranch, uint256 totalPositions, uint256 currentBranchState) overview) vaultData_)",
  "function getMultipleVaultsEntireData(address[] memory vaults_) external view returns (tuple(address vault, tuple(address supply, address borrow) constantVariables, tuple(uint256 supplyRate, uint256 borrowRate, uint256 revenueRate) rates, tuple(address oracle, uint256 oraclePriceOperate, uint256 oraclePriceLiquidate, uint256 collateralFactor, uint256 liquidationThreshold, uint256 liquidationMaxLimit, uint256 withdrawalGap, uint256 liquidationPenalty, uint256 borrowFee, address guardian, uint256 vaultFee, address feeRecipient) configs, tuple(uint256 lastStoredLiquiditySupplyExchangePrice, uint256 lastStoredLiquidityBorrowExchangePrice, uint256 lastStoredVaultSupplyExchangePrice, uint256 lastStoredVaultBorrowExchangePrice, uint256 liquiditySupplyExchangePrice, uint256 liquidityBorrowExchangePrice, uint256 vaultSupplyExchangePrice, uint256 vaultBorrowExchangePrice, uint256 supplyRatioWithInterest, uint256 borrowRatioWithInterest) exchangePrices, tuple(uint256 withdrawalLimit, uint256 withdrawableUntilLimit, uint256 withdrawable, uint256 borrowLimit, uint256 borrowableUntilLimit, uint256 borrowable, uint256 borrowLimitUtilization, uint256 totalSupply, uint256 totalBorrow, uint256 absorbedSupply, uint256 absorbedBorrow) totalSupplyAndBorrow, tuple(uint256 topTick, uint256 currentBranch, uint256 totalBranch, uint256 totalPositions, uint256 currentBranchState) overview)[] vaultData_)",
];

// ABI - Flash Loan Liquidator contract
export const FLASH_LIQUIDATOR_ABI = [
  "function executeLiquidation(tuple(address vault, address debtToken, address collateralToken, uint256 debtAmt, uint256 colPerUnitDebt, bool absorb, uint256 route, bool useMultiHop, bytes swapPath, uint24 poolFee, uint256 minProfit) params) external",
  "function owner() external view returns (address)",
  "function withdrawToken(address token, uint256 amount) external",
  "event LiquidationExecuted(address indexed vault, address indexed debtToken, address indexed collateralToken, uint256 debtLiquidated, uint256 collateralReceived, uint256 profit, uint256 timestamp)",
];

// ABI - ERC20
export const ERC20_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function symbol() external view returns (string)",
  "function name() external view returns (string)",
];

// Uniswap V3 fee tiers
export const UNISWAP_FEES = {
  LOWEST: 100,   // 0.01%
  LOW: 500,      // 0.05%
  MEDIUM: 3000,  // 0.3%
  HIGH: 10000,   // 1%
};
