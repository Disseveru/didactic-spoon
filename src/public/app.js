const state = {
  opportunities: [],
};

const el = {
  chain: document.querySelector("#chain"),
  limit: document.querySelector("#limit"),
  scan: document.querySelector("#scan"),
  execute: document.querySelector("#execute"),
  opportunityId: document.querySelector("#opportunityId"),
  dryRun: document.querySelector("#dryRun"),
  userSpells: document.querySelector("#userSpells"),
  opportunitiesTable: document.querySelector("#opportunitiesTable tbody"),
  executionsTable: document.querySelector("#executionsTable tbody"),
  summary: document.querySelector("#summary"),
  knowledge: document.querySelector("#knowledge"),
};

async function getJson(url, opts) {
  const response = await fetch(url, opts);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? "Request failed");
  }
  return data;
}

function renderOpportunities(items) {
  el.opportunitiesTable.innerHTML = "";
  for (const item of items) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><button data-id="${item.id}" class="fill-id">${item.id.slice(0, 8)}...</button></td>
      <td>${item.chain}</td>
      <td>${item.healthFactor}</td>
      <td>$${item.expectedProfitUsd}</td>
      <td>${item.debtToken.slice(0, 10)}...</td>
    `;
    el.opportunitiesTable.appendChild(row);
  }
}

function renderExecutions(executions) {
  el.executionsTable.innerHTML = "";
  for (const exec of executions) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${new Date(exec.timestamp).toLocaleString()}</td>
      <td>${exec.status}</td>
      <td>${exec.chain}</td>
      <td>${exec.opportunityId}</td>
      <td>$${exec.estimatedProfitUsd}</td>
      <td>${exec.txHash ? exec.txHash.slice(0, 10) + "..." : "-"}</td>
      <td>${exec.message}</td>
    `;
    el.executionsTable.appendChild(row);
  }
}

async function refreshProgress() {
  const payload = await getJson("/api/progress");
  el.summary.textContent = JSON.stringify(payload.summary, null, 2);
  renderExecutions(payload.executions);
}

async function loadKnowledge() {
  const payload = await getJson("/api/knowledge");
  el.knowledge.innerHTML = payload.items.map((item) => `<li>${item}</li>`).join("");
}

el.scan.addEventListener("click", async () => {
  try {
    const payload = await getJson("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chain: el.chain.value || undefined,
        limit: Number(el.limit.value || 10),
      }),
    });
    state.opportunities = payload.opportunities;
    renderOpportunities(state.opportunities);
  } catch (error) {
    alert(error.message);
  }
});

el.execute.addEventListener("click", async () => {
  try {
    const userSpells = el.userSpells.value.trim() ? JSON.parse(el.userSpells.value) : undefined;
    await getJson("/api/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opportunityId: el.opportunityId.value.trim() || undefined,
        dryRun: el.dryRun.checked,
        userSpells,
      }),
    });
    await refreshProgress();
  } catch (error) {
    alert(error.message);
  }
});

el.opportunitiesTable.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  if (target.classList.contains("fill-id")) {
    el.opportunityId.value = target.dataset.id ?? "";
  }
});

await refreshProgress();
await loadKnowledge();
