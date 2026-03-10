import { useState, useEffect, useCallback } from "react";
import "./App.css";

const API = "/api";

function useFetch(url, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    setLoading(true);
    fetch(url)
      .then((r) => r.json())
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [url, ...deps]);
  return { data, loading, error };
}

function formatAddress(addr) {
  if (!addr) return "-";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function formatEth(wei) {
  if (!wei) return "0";
  const n = Number(wei) / 1e18;
  return n < 0.001 ? n.toExponential(2) : n.toFixed(4);
}

const EXPLORERS = {
  arbitrum: "https://arbiscan.io",
  optimism: "https://optimistic.etherscan.io",
  polygon: "https://polygonscan.com",
  base: "https://basescan.org",
};

function explorerUrl(chain, type, hash) {
  const base = EXPLORERS[chain] || EXPLORERS.arbitrum;
  return `${base}/${type}/${hash}`;
}

function App() {
  const [chain, setChain] = useState("arbitrum");
  const [liquidateResult, setLiquidateResult] = useState(null);
  const [liquidateError, setLiquidateError] = useState(null);
  const [phantomConnected, setPhantomConnected] = useState(false);
  const [phantomAddress, setPhantomAddress] = useState(null);
  const [positionCheckAddress, setPositionCheckAddress] = useState("");
  const [positionData, setPositionData] = useState(null);
  const [positionLoading, setPositionLoading] = useState(false);

  const { data: wallet } = useFetch(`${API}/wallet`);
  const { data: balance, loading: balanceLoading } = useFetch(
    `${API}/balance/${chain}`,
    [chain]
  );
  const { data: stats } = useFetch(`${API}/stats`);
  const { data: chains } = useFetch(`${API}/chains`);

  const checkPosition = useCallback(async () => {
    if (!positionCheckAddress.trim()) return;
    setPositionLoading(true);
    setPositionData(null);
    try {
      const res = await fetch(
        `${API}/position/${chain}/${encodeURIComponent(positionCheckAddress.trim())}`
      );
      const data = await res.json();
      setPositionData(data);
    } catch (e) {
      setPositionData({ error: e.message });
    } finally {
      setPositionLoading(false);
    }
  }, [chain, positionCheckAddress]);

  const connectPhantom = useCallback(async () => {
    const ethereum = window.phantom?.ethereum || window.ethereum;
    if (!ethereum) {
      alert("Install Phantom from phantom.app");
      return;
    }
    try {
      const accounts = await ethereum.request({
        method: "eth_requestAccounts",
      });
      if (accounts?.length) {
        setPhantomAddress(accounts[0]);
        setPhantomConnected(true);
      }
    } catch (e) {
      console.error(e);
      setLiquidateError(e.message);
    }
  }, []);

  const handleLiquidate = async (e) => {
    e.preventDefault();
    setLiquidateError(null);
    setLiquidateResult(null);
    const form = e.target;
    const payload = {
      chain,
      collateralAsset: form.collateralAsset.value,
      debtAsset: form.debtAsset.value,
      user: form.user.value,
      debtToCover: form.debtToCover.value,
      receiveAToken: form.receiveAToken.checked,
      swapTarget: form.swapTarget?.value || "0x0000000000000000000000000000000000000000",
      swapData: form.swapData?.value || "0x",
    };
    try {
      const res = await fetch(`${API}/liquidate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Liquidation failed");
      setLiquidateResult(data);
      form.reset();
    } catch (err) {
      setLiquidateError(err.message);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>⚡ Flash Loan Liquidation Bot</h1>
        <p className="tagline">L2 Powerhouse • Instadapp + Aave V3</p>
      </header>

      <main className="main">
        <section className="wallet-section card">
          <h2>Bot Wallet (Phantom)</h2>
          {wallet?.address ? (
            <div className="wallet-info">
              <code className="mono">{wallet.address}</code>
              <a
                href={explorerUrl(chain, "address", wallet.address)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on Explorer ↗
              </a>
            </div>
          ) : (
            <p className="muted">
              Add <code>WALLET_PRIVATE_KEY</code> to .env (see README)
            </p>
          )}
          <div className="balance-row">
            <span>Balance on {chain}:</span>
            {balanceLoading ? (
              <span>...</span>
            ) : (
              <strong className="accent">{formatEth(balance?.eth)} ETH</strong>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={connectPhantom}
          >
            {phantomConnected
              ? `Phantom: ${formatAddress(phantomAddress)}`
              : "Connect Phantom (View)"}
          </button>
        </section>

        <section className="stats-section card">
          <h2>Progress</h2>
          <div className="stats-grid">
            <div className="stat">
              <span className="stat-value">{stats?.totalLiquidations ?? 0}</span>
              <span className="stat-label">Liquidations</span>
            </div>
            <div className="stat">
              <span className="stat-value accent">
                {formatEth(stats?.totalProfitWei)} ETH
              </span>
              <span className="stat-label">Total Profit</span>
            </div>
            <div className="stat">
              <span className="stat-value">
                {stats?.uptime
                  ? `${Math.floor(stats.uptime / 60000)}m`
                  : "-"}
              </span>
              <span className="stat-label">Uptime</span>
            </div>
          </div>
        </section>

        <section className="position-check card">
          <h2>Check Position (Health Factor)</h2>
          <div className="form-row">
            <input
              placeholder="Address to check"
              value={positionCheckAddress}
              onChange={(e) => setPositionCheckAddress(e.target.value)}
              className="mono"
            />
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={checkPosition}
            disabled={positionLoading}
          >
            {positionLoading ? "Checking..." : "Check if Liquidatable"}
          </button>
          {positionData && (
            <div className="position-result">
              {positionData.error ? (
                <p className="muted">{positionData.error}</p>
              ) : (
                <>
                  <p>
                    Health Factor:{" "}
                    <strong
                      className={
                        positionData.isLiquidatable ? "danger" : "accent"
                      }
                    >
                      {positionData.healthFactorNum?.toFixed(4) ?? "N/A"}
                    </strong>
                  </p>
                  <p className="muted">
                    {positionData.isLiquidatable
                      ? "✓ Liquidatable"
                      : "Not liquidatable (HF >= 1)"}
                  </p>
                  <p className="muted small">
                    Collateral: {formatEth(positionData.totalCollateralBase)} |
                    Debt: {formatEth(positionData.totalDebtBase)}
                  </p>
                </>
              )}
            </div>
          )}
        </section>

        <section className="chains-section card">
          <h2>Chain</h2>
          <div className="chain-tabs">
            {(chains || []).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chain-tab ${chain === c.id ? "active" : ""}`}
                onClick={() => setChain(c.id)}
                disabled={!c.hasContract}
                title={!c.hasContract ? "Deploy contract first" : ""}
              >
                {c.name}
                {!c.hasContract && " (no contract)"}
              </button>
            ))}
          </div>
        </section>

        <section className="liquidate-section card">
          <h2>Execute Liquidation</h2>
          <form onSubmit={handleLiquidate} className="liquidate-form">
            <div className="form-row">
              <label>Position Owner (user to liquidate)</label>
              <input
                name="user"
                placeholder="0x..."
                required
                className="mono"
              />
            </div>
            <div className="form-row">
              <label>Debt Asset (token to repay)</label>
              <input
                name="debtAsset"
                placeholder="0x..."
                required
                className="mono"
              />
            </div>
            <div className="form-row">
              <label>Collateral Asset (token to receive)</label>
              <input
                name="collateralAsset"
                placeholder="0x..."
                required
                className="mono"
              />
            </div>
            <div className="form-row">
              <label>Debt to Cover (wei)</label>
              <input
                name="debtToCover"
                placeholder="1000000000000000000"
                required
                className="mono"
              />
            </div>
            <div className="form-row checkbox">
              <input type="checkbox" name="receiveAToken" id="receiveAToken" />
              <label htmlFor="receiveAToken">Receive aTokens</label>
            </div>
            <button type="submit" className="btn btn-primary">
              Liquidate (Flash Loan)
            </button>
          </form>
          {liquidateError && (
            <div className="alert alert-error">{liquidateError}</div>
          )}
          {liquidateResult && (
            <div className="alert alert-success">
              Tx:{" "}
              <a
                href={explorerUrl(liquidateResult.chain || chain, "tx", liquidateResult.txHash)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {liquidateResult.txHash?.slice(0, 18)}...
              </a>
            </div>
          )}
        </section>

        <section className="history-section card">
          <h2>Liquidation History</h2>
          {(stats?.liquidations?.length ?? 0) === 0 ? (
            <p className="muted">No liquidations yet</p>
          ) : (
            <ul className="history-list">
              {[...(stats?.liquidations ?? [])].reverse().slice(0, 10).map((l, i) => (
                <li key={i} className="history-item">
                  <a
                    href={explorerUrl(l.chain, "tx", l.txHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {l.txHash?.slice(0, 10)}...
                  </a>
                  <span className="muted">{l.chain}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>
          Instadapp SDK • Aave V3 • L2 chains for low gas • Profits to your
          wallet
        </p>
      </footer>
    </div>
  );
}

export default App;
