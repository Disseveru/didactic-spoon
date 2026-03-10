import { ExecutionRecord, ExecutionSummary } from "./types.js";

export class ProfitLedger {
  private readonly executions: ExecutionRecord[] = [];

  add(record: ExecutionRecord): void {
    this.executions.unshift(record);
  }

  list(limit = 100): ExecutionRecord[] {
    return this.executions.slice(0, limit);
  }

  summary(): ExecutionSummary {
    const totalExecutions = this.executions.length;
    const successCount = this.executions.filter((entry) => entry.status === "submitted").length;
    const dryRunCount = this.executions.filter((entry) => entry.status === "dry_run").length;
    const failedCount = this.executions.filter((entry) => entry.status === "failed").length;
    const totalRealizedProfitUsd = Number(
      this.executions.reduce((acc, entry) => acc + entry.realizedProfitUsd, 0).toFixed(4),
    );
    const totalGasCostUsd = Number(
      this.executions.reduce((acc, entry) => acc + entry.gasCostUsd, 0).toFixed(4),
    );

    return {
      totalExecutions,
      successCount,
      dryRunCount,
      failedCount,
      totalRealizedProfitUsd,
      totalGasCostUsd,
      netProfitUsd: Number((totalRealizedProfitUsd - totalGasCostUsd).toFixed(4)),
    };
  }
}
