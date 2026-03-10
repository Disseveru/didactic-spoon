import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  ENABLE_LIVE_EXECUTION: z.coerce.boolean().default(false),
  DEFAULT_DRY_RUN: z.coerce.boolean().default(true),
  PRIVATE_KEY: z.string().optional(),
  DSA_ACCOUNT_ID: z.coerce.number().optional(),
  ORIGIN_ADDRESS: z.string().optional(),
  MIN_PROFIT_USD: z.coerce.number().default(5),

  RPC_ARBITRUM: z.string().url().optional(),
  RPC_OPTIMISM: z.string().url().optional(),
  RPC_POLYGON: z.string().url().optional(),
  RPC_BASE: z.string().url().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("Invalid environment configuration", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
