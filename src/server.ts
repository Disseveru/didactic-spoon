import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import cors from "cors";
import express from "express";
import { z } from "zod";

import { CHAIN_CONFIGS } from "./config/chains.js";
import { env } from "./config/env.js";
import { InstadappExecutor } from "./core/instadappExecutor.js";
import { instadappKnowledge } from "./core/instadappKnowledge.js";
import { OpportunityScanner } from "./core/opportunityScanner.js";
import { ProfitLedger } from "./core/profitLedger.js";
import { LiquidationOpportunity, SupportedChainKey } from "./core/types.js";

const app = express();
app.use(cors());
app.use(express.json());

const scanner = new OpportunityScanner();
const executor = new InstadappExecutor();
const ledger = new ProfitLedger();
const opportunities = new Map<string, LiquidationOpportunity>();

const scanSchema = z.object({
  chain: z.enum(["arbitrum", "optimism", "polygon", "base"]).optional(),
  limit: z.coerce.number().min(1).max(100).default(10),
});

const executeSchema = z.object({
  opportunityId: z.string().optional(),
  chain: z.enum(["arbitrum", "optimism", "polygon", "base"]).optional(),
  debtToken: z.string().optional(),
  debtToCoverWei: z.string().optional(),
  expectedProfitUsd: z.coerce.number().optional(),
  dryRun: z.coerce.boolean().optional(),
  userSpells: z
    .array(
      z.object({
        connector: z.string(),
        method: z.string(),
        args: z.array(z.unknown()).default([]),
      }),
    )
    .optional(),
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    mode: env.ENABLE_LIVE_EXECUTION ? "live-enabled" : "safe-monitoring",
    dryRunDefault: env.DEFAULT_DRY_RUN,
    minProfitUsd: env.MIN_PROFIT_USD,
  });
});

app.get("/api/chains", (_req, res) => {
  res.json(
    Object.values(CHAIN_CONFIGS).map((config) => ({
      ...config,
      rpcConfigured: Boolean(process.env[config.rpcEnvKey]),
    })),
  );
});

app.get("/api/knowledge", (_req, res) => {
  res.json({
    title: "Instadapp SDK quick notes",
    items: instadappKnowledge,
  });
});

app.post("/api/scan", (req, res) => {
  const parsed = scanSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const list = scanner.scan(parsed.data.chain, parsed.data.limit);
  for (const item of list) {
    opportunities.set(item.id, item);
  }

  return res.json({ opportunities: list });
});

app.post("/api/execute", async (req, res) => {
  const parsed = executeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const input = parsed.data;
    const fromOpportunity = input.opportunityId ? opportunities.get(input.opportunityId) : undefined;

    const chain = (input.chain ?? fromOpportunity?.chain) as SupportedChainKey | undefined;
    const debtToken = input.debtToken ?? fromOpportunity?.debtToken;
    const debtToCoverWei = input.debtToCoverWei ?? fromOpportunity?.debtToCoverWei;
    const expectedProfitUsd = input.expectedProfitUsd ?? fromOpportunity?.expectedProfitUsd ?? 0;

    if (!chain || !debtToken || !debtToCoverWei) {
      return res.status(400).json({
        error:
          "Provide either a known opportunityId or manual fields: chain, debtToken, debtToCoverWei.",
      });
    }

    const record = await executor.execute({
      opportunityId: input.opportunityId ?? "manual",
      chain,
      debtToken,
      debtToCoverWei,
      expectedProfitUsd,
      dryRun: input.dryRun,
      userSpells: input.userSpells,
    });

    ledger.add(record);
    return res.json({ execution: record });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown execution error";
    const failRecord = {
      id: randomUUID(),
      opportunityId: parsed.data.opportunityId ?? "manual",
      chain: (parsed.data.chain ?? "arbitrum") as SupportedChainKey,
      status: "failed" as const,
      estimatedProfitUsd: parsed.data.expectedProfitUsd ?? 0,
      realizedProfitUsd: 0,
      gasCostUsd: 0,
      message,
      timestamp: new Date().toISOString(),
    };
    ledger.add(failRecord);

    return res.status(500).json({ error: message, execution: failRecord });
  }
});

app.get("/api/progress", (_req, res) => {
  res.json({
    summary: ledger.summary(),
    executions: ledger.list(100),
  });
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, "public")));

app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Liquidation dashboard listening on http://localhost:${env.PORT}`);
});
