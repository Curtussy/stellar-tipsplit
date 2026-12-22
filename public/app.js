const $ = (id) => document.getElementById(id);
const roles = ["creator", "platform", "collaborator"];

function showError(msg) { $("error").textContent = msg || ""; }

function renderAccounts(state) {
  if (!state.ready) return;
  const rows = Object.entries(state.accounts).map(([role, a]) =>
    `<tr><th>${role}</th><td><a href="${a.explorerUrl}" target="_blank" rel="noreferrer">${a.address.slice(0, 8)}…${a.address.slice(-6)}</a></td><td>${a.balanceXlm} XLM</td></tr>`,
  ).join("");
  $("accounts").innerHTML = `<table>${rows}</table>`;
  $("tip").disabled = false;
}

function splitBps() {
  return Object.fromEntries(roles.map((r) => [r, Number($(r).value) * 100]));
}
function refreshSplit() {
  let total = 0;
  for (const r of roles) { $(r + "Val").textContent = $(r).value + "%"; total += Number($(r).value); }
  $("splitTotal").textContent = total === 100
    ? "Split adds up to 100% ✓"
    : `Split adds up to ${total}% — must be exactly 100%`;
  $("tip").disabled = total !== 100 || !$("accounts").innerHTML;
}
roles.forEach((r) => $(r).addEventListener("input", refreshSplit));
refreshSplit();

$("setup").addEventListener("click", async () => {
  showError(""); $("setup").disabled = true; $("setup").textContent = "Funding via Friendbot…";
  try {
    const res = await fetch("/api/setup", { method: "POST" });
    const state = await res.json();
    if (!res.ok) throw new Error(state.error);
    renderAccounts(state); refreshSplit();
    $("setup").textContent = "Demo accounts ready ✓";
  } catch (e) { showError(e.message); $("setup").disabled = false; }
});

$("tip").addEventListener("click", async () => {
  showError(""); $("tip").disabled = true; $("tip").textContent = "Submitting to testnet…";
  try {
    const bps = splitBps();
    const res = await fetch("/api/tip", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountXlm: $("amount").value,
        creatorBps: bps.creator, platformBps: bps.platform, collaboratorBps: bps.collaborator,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    const r = data.receipt;
    $("receiptSection").hidden = false;
    $("receipt").innerHTML =
      `<p>Sent <strong>${r.totalXlm} test XLM</strong> in one transaction (ledger ${r.ledger}).</p>` +
      `<table>${r.parts.map((p) => `<tr><th>${p.label}</th><td>${p.bps / 100}%</td><td>${p.xlm} XLM</td></tr>`).join("")}</table>` +
      `<p>Tx hash: <a href="${r.explorerUrl}" target="_blank" rel="noreferrer">${r.hash}</a></p>`;
    renderAccounts(data.state);
  } catch (e) { showError(e.message); }
  $("tip").textContent = "Send split tip"; refreshSplit();
});
