# ⚡ Flash Loan Liquidation Bot

A flash loan liquidation bot using **Instadapp SDK** concepts and **Aave V3** on L2 chains. Profits return to your Phantom wallet.

## Features

- **Flash loans** – No upfront capital; borrow → liquidate → repay in one tx
- **L2 focused** – Arbitrum, Optimism, Polygon, Base (low gas)
- **Web dashboard** – Track progress, execute liquidations, view history
- **Phantom wallet** – Use your Phantom EVM wallet for gas; profits go to the same address

## Quick Start

### 1. Install

```bash
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and set:

- **`WALLET_PRIVATE_KEY`** – Your Phantom EVM private key  
  (Phantom → Settings → Security → Export Private Key)  
  ⚠️ Use a dedicated wallet with only gas funds.

- **RPC URLs** – Optional; defaults work. For better speed use Alchemy/Infura.

### 3. Deploy Liquidation Contract (per chain)

```bash
# Arbitrum (recommended for L2)
npm run deploy:arbitrum --workspace=contracts

# Others
npm run deploy:optimism --workspace=contracts
npm run deploy:polygon --workspace=contracts
npm run deploy:base --workspace=contracts
```

Copy the contract address into `.env`:

```
LIQUIDATION_CONTRACT_ARBITRUM=0x...
```

### 4. Run

```bash
# Backend + Frontend
npm run dev
```

- **API**: http://localhost:3001  
- **UI**: http://localhost:5173  

Or run separately:

```bash
npm run dev:backend   # Port 3001
npm run dev:frontend  # Port 5173
```

## Architecture

| Component | Role |
|-----------|------|
| **FlashLoanLiquidator.sol** | Aave V3 flash loan receiver: borrow debt token → liquidationCall → swap collateral → repay → keep profit |
| **Backend** | Express API; executes liquidations via your wallet; tracks stats |
| **Frontend** | React UI; shows wallet, balance, stats, liquidation form and history |

## Executing a Liquidation

1. Find a liquidatable position (HF &lt; 1) via Aave UI or subgraph.
2. In the dashboard, enter:
   - **Position owner** – Borrower address
   - **Debt asset** – Token to repay (e.g. USDC)
   - **Collateral asset** – Token to receive (e.g. ETH)
   - **Debt to cover** – Amount in wei
3. Choose chain and submit.

When collateral ≠ debt asset, you must provide **swap target** and **swap data** to convert collateral to the debt token. For same-asset liquidations (e.g. USDC debt → USDC collateral), use `0x0` for swap.

## Phantom Wallet Address

Your bot wallet address is derived from `WALLET_PRIVATE_KEY`. The UI shows this address and the backend uses it for all liquidations. Profits go to this address.

## Security

- **Never commit `.env` or private keys.**
- Use a dedicated Phantom wallet only for gas and profits.
- Test on testnets before mainnet.

## Tech Stack

- **Solidity** – Aave V3 flash loans + liquidation
- **Instadapp** – SDK patterns (dsa-connect) and aggregator references
- **ethers.js v6** – Interactions
- **React + Vite** – Dashboard
- **Express** – API server
