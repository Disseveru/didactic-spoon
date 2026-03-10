# Instadapp L2 Liquidation Dashboard

Browser-based dashboard + API toolkit for building and testing **Instadapp SDK flash-loan liquidation flows** on low-fee L2s.

## What this repository now includes

- TypeScript API server (`src/server.ts`)
- Browser dashboard (`src/public/*`)
- Instadapp execution module (`src/core/instadappExecutor.ts`)
- L2 chain presets (Arbitrum, Optimism, Base, Polygon)
- Opportunity scanner (safe simulated feed, extendable to real feeds)
- Execution and profit tracking ledger
- **Dry-run by default** and explicit live-execution safety switches

## Instadapp SDK knowledge implemented

This project wraps the official `dsa-connect` SDK usage pattern:

1. Create spells with:
   - `dsa.Spell().add({ connector, method, args })`
2. Build flash-loan callback body:
   - `dsa.instapool_v2.encodeFlashCastData(spells)`
3. Wrap with flash loan:
   - `flashBorrowAndCast(...)`
4. Ensure callback repays flash loan:
   - `flashPayback(...)`
5. Cast transaction via DSA:
   - `dsa.cast({ spells })`

## Safety model

- `DEFAULT_DRY_RUN=true` by default.
- `ENABLE_LIVE_EXECUTION=false` by default.
- Live mode requires:
  - RPC URL for chain
  - `PRIVATE_KEY`
  - `DSA_ACCOUNT_ID`
  - At least one explicit custom liquidation spell payload
- No secrets are hardcoded.

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Open:

- `http://localhost:3000`

## Cloud agent environment defaults

This repo now includes `.cursor/environment.json` with:

- Node 22 base image
- idempotent dependency preinstall (`npm ci`)
- dev dependency availability (`typescript`, `tsx`, `@types/*`)
- startup health check (`npm run check`)

This allows cloud agents to run `npm run check` and `npm run start` immediately after boot.

## API endpoints

- `GET /api/health`
- `GET /api/chains`
- `GET /api/knowledge`
- `POST /api/scan`
- `POST /api/execute`
- `GET /api/progress`

## Example execute payload

```json
{
  "opportunityId": "uuid-here",
  "dryRun": true,
  "userSpells": [
    {
      "connector": "AAVE-V3-A",
      "method": "YOUR_LIQUIDATION_METHOD",
      "args": ["..."]
    }
  ]
}
```

## Notes on real liquidation logic

The current code intentionally keeps the liquidation body spell as user-supplied strategy input. This avoids unsafe assumptions and makes it clear where audited, production-grade liquidation logic must be inserted.