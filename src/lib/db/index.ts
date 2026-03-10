import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "liquidations.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  initSchema(db);
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS liquidations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_hash TEXT UNIQUE,
      chain TEXT NOT NULL,
      chain_id INTEGER NOT NULL,
      vault_address TEXT NOT NULL,
      debt_token TEXT NOT NULL,
      debt_token_symbol TEXT,
      collateral_token TEXT NOT NULL,
      collateral_token_symbol TEXT,
      debt_liquidated TEXT NOT NULL,
      collateral_received TEXT NOT NULL,
      profit TEXT NOT NULL,
      profit_usd REAL,
      gas_used TEXT,
      gas_price TEXT,
      gas_cost_usd REAL,
      net_profit_usd REAL,
      status TEXT DEFAULT 'success',
      error_message TEXT,
      executed_at INTEGER NOT NULL,
      block_number INTEGER
    );

    CREATE TABLE IF NOT EXISTS bot_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      chain TEXT,
      message TEXT NOT NULL,
      data TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS bot_stats (
      id INTEGER PRIMARY KEY DEFAULT 1,
      total_liquidations INTEGER DEFAULT 0,
      total_profit_usd REAL DEFAULT 0,
      total_gas_cost_usd REAL DEFAULT 0,
      total_net_profit_usd REAL DEFAULT 0,
      successful_liquidations INTEGER DEFAULT 0,
      failed_attempts INTEGER DEFAULT 0,
      last_scan_at INTEGER,
      bot_started_at INTEGER,
      is_running INTEGER DEFAULT 0,
      wallet_address TEXT,
      updated_at INTEGER DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chain TEXT NOT NULL,
      vault_address TEXT NOT NULL,
      debt_token TEXT NOT NULL,
      collateral_token TEXT NOT NULL,
      debt_amount TEXT NOT NULL,
      collateral_amount TEXT NOT NULL,
      profit_estimate_usd REAL,
      found_at INTEGER NOT NULL,
      executed INTEGER DEFAULT 0
    );

    INSERT OR IGNORE INTO bot_stats (id) VALUES (1);
  `);
}

export interface LiquidationRecord {
  id?: number;
  tx_hash: string;
  chain: string;
  chain_id: number;
  vault_address: string;
  debt_token: string;
  debt_token_symbol?: string;
  collateral_token: string;
  collateral_token_symbol?: string;
  debt_liquidated: string;
  collateral_received: string;
  profit: string;
  profit_usd?: number;
  gas_used?: string;
  gas_price?: string;
  gas_cost_usd?: number;
  net_profit_usd?: number;
  status: string;
  error_message?: string;
  executed_at: number;
  block_number?: number;
}

export interface BotStats {
  total_liquidations: number;
  total_profit_usd: number;
  total_gas_cost_usd: number;
  total_net_profit_usd: number;
  successful_liquidations: number;
  failed_attempts: number;
  last_scan_at?: number;
  bot_started_at?: number;
  is_running: number;
  wallet_address?: string;
  updated_at: number;
}

export function insertLiquidation(record: LiquidationRecord): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO liquidations (
      tx_hash, chain, chain_id, vault_address, debt_token, debt_token_symbol,
      collateral_token, collateral_token_symbol, debt_liquidated, collateral_received,
      profit, profit_usd, gas_used, gas_price, gas_cost_usd, net_profit_usd,
      status, error_message, executed_at, block_number
    ) VALUES (
      @tx_hash, @chain, @chain_id, @vault_address, @debt_token, @debt_token_symbol,
      @collateral_token, @collateral_token_symbol, @debt_liquidated, @collateral_received,
      @profit, @profit_usd, @gas_used, @gas_price, @gas_cost_usd, @net_profit_usd,
      @status, @error_message, @executed_at, @block_number
    )
  `);
  stmt.run(record);

  // Update stats
  if (record.status === "success") {
    db.prepare(`
      UPDATE bot_stats SET
        total_liquidations = total_liquidations + 1,
        successful_liquidations = successful_liquidations + 1,
        total_profit_usd = total_profit_usd + COALESCE(@profit_usd, 0),
        total_gas_cost_usd = total_gas_cost_usd + COALESCE(@gas_cost_usd, 0),
        total_net_profit_usd = total_net_profit_usd + COALESCE(@net_profit_usd, 0),
        updated_at = unixepoch()
      WHERE id = 1
    `).run({ profit_usd: record.profit_usd || 0, gas_cost_usd: record.gas_cost_usd || 0, net_profit_usd: record.net_profit_usd || 0 });
  } else {
    db.prepare(`
      UPDATE bot_stats SET
        total_liquidations = total_liquidations + 1,
        failed_attempts = failed_attempts + 1,
        updated_at = unixepoch()
      WHERE id = 1
    `).run();
  }
}

export function getLiquidations(limit = 50, offset = 0): LiquidationRecord[] {
  const db = getDb();
  return db.prepare(`
    SELECT * FROM liquidations ORDER BY executed_at DESC LIMIT ? OFFSET ?
  `).all(limit, offset) as LiquidationRecord[];
}

export function getBotStats(): BotStats {
  const db = getDb();
  return db.prepare("SELECT * FROM bot_stats WHERE id = 1").get() as BotStats;
}

export function updateBotStatus(isRunning: boolean, walletAddress?: string): void {
  const db = getDb();
  if (isRunning) {
    db.prepare(`
      UPDATE bot_stats SET 
        is_running = 1, 
        bot_started_at = COALESCE(bot_started_at, unixepoch()),
        wallet_address = COALESCE(@wallet, wallet_address),
        updated_at = unixepoch()
      WHERE id = 1
    `).run({ wallet: walletAddress || null });
  } else {
    db.prepare(`
      UPDATE bot_stats SET 
        is_running = 0, 
        bot_started_at = NULL,
        updated_at = unixepoch()
      WHERE id = 1
    `).run();
  }
}

export function updateLastScan(): void {
  const db = getDb();
  db.prepare(`
    UPDATE bot_stats SET last_scan_at = unixepoch(), updated_at = unixepoch() WHERE id = 1
  `).run();
}

export function logBotEvent(eventType: string, message: string, chain?: string, data?: unknown): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO bot_events (event_type, chain, message, data, created_at)
    VALUES (?, ?, ?, ?, unixepoch())
  `).run(eventType, chain || null, message, data ? JSON.stringify(data) : null);
}

export function getBotEvents(limit = 50): Array<{
  id: number;
  event_type: string;
  chain?: string;
  message: string;
  data?: string;
  created_at: number;
}> {
  const db = getDb();
  return db.prepare(`
    SELECT * FROM bot_events ORDER BY created_at DESC LIMIT ?
  `).all(limit) as Array<{
    id: number;
    event_type: string;
    chain?: string;
    message: string;
    data?: string;
    created_at: number;
  }>;
}

export function recordOpportunity(data: {
  chain: string;
  vault_address: string;
  debt_token: string;
  collateral_token: string;
  debt_amount: string;
  collateral_amount: string;
  profit_estimate_usd?: number;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO opportunities (
      chain, vault_address, debt_token, collateral_token,
      debt_amount, collateral_amount, profit_estimate_usd, found_at
    ) VALUES (
      @chain, @vault_address, @debt_token, @collateral_token,
      @debt_amount, @collateral_amount, @profit_estimate_usd, unixepoch()
    )
  `).run(data);
}
