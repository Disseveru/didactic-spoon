# AGENTS.md

## Cursor Cloud specific instructions

### Overview

Single-service Node.js 22 + TypeScript application: an Instadapp L2 Liquidation Dashboard with Express API server and browser-based UI on port 3000. No database, no Docker, no external services required for development.

### Standard commands

See `package.json` scripts and `README.md` for full details:

- **Type check:** `npm run check`
- **Build:** `npm run build`
- **Dev server:** `npm run dev` (tsx watch, port 3000)
- **Start:** `npm run start` (tsx, no watch)

### Non-obvious caveats

- The `.env` file must exist before starting the server. Copy from `.env.example` if missing: `cp .env.example .env`.
- The app runs in **dry-run/simulated mode** by default, which does not require real RPC keys, wallets, or any external services. All scan data is simulated.
- The `/api/execute` endpoint instantiates a `dsa-connect` client that makes RPC calls. If the RPC URL placeholders in `.env` are not replaced with real Alchemy/Infura keys, executing (even in dry-run) will crash the server with `Invalid JSON RPC response`. Scanning and all other endpoints work fine with placeholder URLs.
- The `dsa-connect` SDK logs warnings like `AAVE-V3-A is invalid connector` and `INSTAPOOL-C is invalid connector` to stderr on startup — these are expected and non-blocking for simulated mode.
- Node.js 22 is required (`engines` field in `package.json` and `.nvmrc`). The `punycode` deprecation warning from `dsa-connect` transitive deps is harmless.
