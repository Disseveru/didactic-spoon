# Flash Loan Liquidation Bot

Automated flash loan liquidation bot powered by **Instadapp Fluid Protocol** and **Instadapp Flash Loan Aggregator**, targeting L2 chains for minimal gas costs.

## Architecture

```
FlashLiquidator.sol          → Executes flash loan + liquidation in one tx
├── Instadapp Flash Loan     → Zero-capital borrowing (Aave, Balancer, MakerDAO)
├── Fluid Vault liquidate()  → Liquidates undercollateralized positions
└── Uniswap V3 swap          → Converts collateral → debt token for repayment

Liquidation Bot (TypeScript) → Monitors & triggers liquidations
├── FluidVaultLiquidationResolver → Finds profitable swaps
├── VaultResolver            → Discovers all Fluid vaults
└── Multi-chain scanner      → Arbitrum, Base, Optimism, Polygon

Web Dashboard (Next.js)      → Real-time tracking & control UI
├── Bot start/stop control
├── Live profit charts
├── Liquidation history
└── Activity event log
```

## Supported Chains (L2 Focus)

| Chain     | Flash Loan Aggregator | Status |
|-----------|----------------------|--------|
| Arbitrum  | 0x1f882522DF99820dF8e586b6df8bAae2b91a782d | ✅ Active |
| Base      | 0x619Ad2D02dBeE6ebA3CDbDA3F98430410e892882 | ✅ Active |
| Optimism  | 0x84E6b05A089d5677A702cF61dc14335b4bE5b282 | ✅ Active |
| Polygon   | 0xB2A7F20D10A006B0bEA86Ce42F2524Fde5D6a0F4 | ✅ Active |

## Quick Start

### 1. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and set:
```bash
# Your EVM wallet private key (from Phantom, MetaMask, etc.)
PRIVATE_KEY=your_private_key_here

# Enabled chains (comma-separated)
ENABLED_CHAINS=arbitrum,base

# Profit thresholds
MIN_PROFIT_USD=5
MAX_GAS_PRICE_GWEI=10
```

### 2. Deploy Liquidator Contract

Deploy to your preferred L2 chain(s):
```bash
# Arbitrum (recommended - most Fluid liquidity)
npm run deploy:arbitrum

# Base
npm run deploy:base

# Optimism
npm run deploy:optimism
```

Add the deployed address to `.env`:
```bash
LIQUIDATOR_ADDRESS_ARBITRUM=0x...
LIQUIDATOR_ADDRESS_BASE=0x...
```

### 3. Start the Dashboard

```bash
npm run dev    # Development
npm start      # Production (after npm run build)
```

Open http://localhost:3000

### 4. Start the Bot

Either via the web dashboard (click "Start Bot") or:
```bash
POST http://localhost:3000/api/bot
{"action": "start"}
```

## How It Works

### Liquidation Flow
1. **Scan** - Bot calls `FluidVaultLiquidationResolver.getAllVaultsSwapData()` every 15s
2. **Evaluate** - Calculates profit: `collateral_value - debt_value - flash_loan_fee - swap_slippage`
3. **Execute** - If profitable, calls `FlashLiquidator.executeLiquidation()`:
   - Flash borrows debt tokens from Instadapp aggregator (0.09% fee)
   - Calls `vault.liquidate()` to receive discounted collateral
   - Swaps collateral → debt token via Uniswap V3
   - Repays flash loan + fee
   - Profit sent to your wallet

### Profit Calculation
```
Gross Profit = (collateral_USD - debt_USD)
Net Profit   = Gross - Flash Loan Fee (0.09%) - Swap Slippage (0.5%) - Gas
```

On L2 chains, gas costs are typically < $0.10 per transaction, maximizing net profit.

## Key Contract Addresses (Same on All Chains)

| Contract | Address |
|----------|---------|
| FluidVaultLiquidationResolver | 0xd8d1a39b1Fe519113b6D8e1E82Dc92aedaD40948 |
| FluidVaultResolver | 0xA5C3E16523eeeDDcC34706b0E6bE88b4c6EA95cC |
| FluidVaultFactory | 0x324c5Dc1fC42c7a4D43d92df1eBA58a54d13Bf2d |

## Security Notes

- The `FlashLiquidator` contract is `Ownable` - only your wallet can execute liquidations
- Profits are automatically sent to the owner address after each liquidation
- The contract has a `withdrawToken()` function for emergency fund recovery
- Private key is read from environment variables, never stored in code

## Bot Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `MIN_PROFIT_USD` | 5 | Minimum net profit to execute |
| `MAX_GAS_PRICE_GWEI` | 10 | Skip if gas price exceeds this |
| `MONITOR_INTERVAL_MS` | 15000 | Scan interval (15 seconds) |
| `ENABLED_CHAINS` | arbitrum,base | Chains to monitor |
