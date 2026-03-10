export type SupportedChainKey = "arbitrum" | "optimism" | "polygon" | "base";

export type OpportunitySource = "simulated" | "manual";

export interface LiquidationOpportunity {
  id: string;
  source: OpportunitySource;
  chain: SupportedChainKey;
  protocol: "aave-v3";
  borrower: string;
  debtToken: string;
  collateralToken: string;
  debtToCoverWei: string;
  expectedProfitUsd: number;
  healthFactor: number;
  detectedAt: string;
}

export type ExecutionStatus = "queued" | "dry_run" | "submitted" | "failed";

export interface ExecutionRecord {
  id: string;
  opportunityId: string;
  chain: SupportedChainKey;
  status: ExecutionStatus;
  txHash?: string;
  estimatedProfitUsd: number;
  realizedProfitUsd: number;
  gasCostUsd: number;
  message: string;
  timestamp: string;
}

export interface ExecutionSummary {
  totalExecutions: number;
  successCount: number;
  dryRunCount: number;
  failedCount: number;
  totalRealizedProfitUsd: number;
  totalGasCostUsd: number;
  netProfitUsd: number;
}
