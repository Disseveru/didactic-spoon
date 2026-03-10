import { randomUUID } from "node:crypto";

import DSA from "dsa-connect";
import Web3 from "web3";

import { CHAIN_CONFIGS } from "../config/chains.js";
import { env } from "../config/env.js";
import { ExecutionRecord, SupportedChainKey } from "./types.js";

export interface UserSpell {
  connector: string;
  method: string;
  args: unknown[];
}

export interface ExecuteLiquidationParams {
  opportunityId: string;
  chain: SupportedChainKey;
  debtToken: string;
  debtToCoverWei: string;
  expectedProfitUsd: number;
  dryRun?: boolean;
  userSpells?: UserSpell[];
}

type DsaClient = any;
const DSAClass = DSA as unknown as new (web3: any, chainId: number) => DsaClient;
const Web3Class = Web3 as unknown as new (provider: string) => any;

export class InstadappExecutor {
  private readonly dsaClients = new Map<SupportedChainKey, DsaClient>();

  private getOrCreateClient(chain: SupportedChainKey): DsaClient {
    const existing = this.dsaClients.get(chain);
    if (existing) {
      return existing;
    }

    const chainConfig = CHAIN_CONFIGS[chain];
    const rpcUrl = process.env[chainConfig.rpcEnvKey];
    if (!rpcUrl) {
      throw new Error(`Missing RPC URL for ${chainConfig.name}. Set ${chainConfig.rpcEnvKey} in .env.`);
    }

    const web3 = new Web3Class(rpcUrl);
    const client = new DSAClass(web3, chainConfig.chainId);
    this.dsaClients.set(chain, client);
    return client;
  }

  async execute(params: ExecuteLiquidationParams): Promise<ExecutionRecord> {
    const dryRun = params.dryRun ?? env.DEFAULT_DRY_RUN;
    const client = this.getOrCreateClient(params.chain);
    const chainConfig = CHAIN_CONFIGS[params.chain];

    const flashloanBodySpells = client.Spell();
    for (const spell of params.userSpells ?? []) {
      flashloanBodySpells.add(spell);
    }

    // Pay back flash loan as final action inside flashloan callback.
    flashloanBodySpells.add({
      connector: chainConfig.flashloanConnector,
      method: "flashPayback",
      args: [params.debtToken, params.debtToCoverWei, 0, 0],
    });

    const encodedBody = client.instapool_v2.encodeFlashCastData(flashloanBodySpells);

    const wrappedSpells = client.Spell();
    wrappedSpells.add({
      connector: chainConfig.flashloanConnector,
      method: "flashBorrowAndCast",
      args: [params.debtToken, params.debtToCoverWei, chainConfig.flashloanRoute, encodedBody, "0x"],
    });

    const castData = client.encodeCastABI({ spells: wrappedSpells });

    if (dryRun) {
      return {
        id: randomUUID(),
        opportunityId: params.opportunityId,
        chain: params.chain,
        status: "dry_run",
        estimatedProfitUsd: params.expectedProfitUsd,
        realizedProfitUsd: 0,
        gasCostUsd: 0,
        message: `Dry run complete. Encoded cast data length: ${castData.length}.`,
        timestamp: new Date().toISOString(),
      };
    }

    if (!env.ENABLE_LIVE_EXECUTION) {
      throw new Error("Live execution is disabled. Set ENABLE_LIVE_EXECUTION=true to enable.");
    }

    if (!env.PRIVATE_KEY || !env.DSA_ACCOUNT_ID) {
      throw new Error("Set PRIVATE_KEY and DSA_ACCOUNT_ID before live execution.");
    }

    if (!params.userSpells?.length) {
      throw new Error("No liquidation spell provided. Refusing live flash-loan execution.");
    }

    await client.setAccount(env.DSA_ACCOUNT_ID);
    const txHash = await client.cast({ spells: wrappedSpells });

    return {
      id: randomUUID(),
      opportunityId: params.opportunityId,
      chain: params.chain,
      status: "submitted",
      txHash,
      estimatedProfitUsd: params.expectedProfitUsd,
      realizedProfitUsd: params.expectedProfitUsd,
      gasCostUsd: 0,
      message: "Transaction submitted through Instadapp DSA.",
      timestamp: new Date().toISOString(),
    };
  }
}
