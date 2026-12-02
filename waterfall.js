/** Bond Trader waterfall formulas — WF-1 / WF-2 / WF-3. */

const WF_FORMULAS = [
  {
    id: "pass-through-strip",
    label: "Pass-Through Strip",
    path: "/api/waterfall/formulas/pass-through-strip",
    requires: { collateral: true, classBalance: true },
    fields: [
      { id: "asset_principal", label: "Asset principal", type: "number", value: 1000000 },
      { id: "share_pct", label: "Share %", type: "number", value: 40 },
    ],
    defaultsFromDeal() {
      const cls = classFieldDefaults();
      const asset = collateralAssetPrincipal();
      const groupBal = groupCollateralBalance();
      let share_pct = 40;
      if (cls.balance && groupBal) {
        share_pct = Math.round((Number(cls.balance) / Number(groupBal)) * 10000) / 100;
      }
      return {
        asset_principal: asset ?? cls.balance,
        share_pct,
      };
    },
  },
  {
    id: "sequential-block",
    label: "Sequential Block",
    path: "/api/waterfall/formulas/sequential-block",
    requires: { collateral: true },
    fields: [
      { id: "asset_principal", label: "Asset principal", type: "number", value: 1000000 },
      { id: "block_share_pct", label: "Block share %", type: "number", value: 100 },
    ],
    defaultsFromDeal() {
      return {
        asset_principal: collateralAssetPrincipal() ?? 0,
        block_share_pct: 100,
      };
    },
  },
  {
    id: "balance-factor",
    label: "Balance Factor",
    path: "/api/waterfall/formulas/balance-factor",
    requires: { classBalance: true },
    fields: [
      { id: "original_balance", label: "Original balance", type: "number", value: 1000000 },
      { id: "factor", label: "Factor", type: "number", value: 0.95, step: "0.0001" },
    ],
    defaultsFromDeal() {
      const cls = classFieldDefaults();
      const t = currentTranche();
      const orig = Number(parseMoneyish(t?.orig_bal)) || cls.balance || 1000000;
      const current = Number(cls.balance) || orig;
      const factor = orig > 0 ? Math.round((current / orig) * 1e8) / 1e8 : 1;
      return {
        original_balance: orig,
        factor: Number.isFinite(factor) ? factor : 1,
      };
    },
  },
];

let activeWfFormula = WF_FORMULAS[0].id;

function wfEligibility() {
  return WF_FORMULAS.find((f) => f.id === activeWfFormula)?.requires || {};
}

function applyWfDealDefaults() {
  const formula = WF_FORMULAS.find((f) => f.id === activeWfFormula);
  if (!formula?.defaultsFromDeal) return;
  applyFieldDefaults("wf_", formula.defaultsFromDeal());
}

function renderWfFormulaUI() {
  const tabs = document.getElementById("wfFormulaTabs");
  const panel = document.getElementById("wfFormulaPanel");
  if (!tabs || !panel) return;

  tabs.innerHTML = WF_FORMULAS.map(
    (f) =>
      `<button type="button" class="tab ${f.id === activeWfFormula ? "active" : ""}" data-id="${f.id}">${f.label}</button>`
  ).join("");

  const formula = WF_FORMULAS.find((f) => f.id === activeWfFormula);
  panel.innerHTML = `
    <div class="form-grid form-grid-3">
      ${formula.fields
        .map(
          (field) => `
            <label>
              <span>${field.label}</span>
              <input id="wf_${field.id}" type="${field.type}" value="${field.value}" ${
                field.step ? `step="${field.step}"` : ""
              } />
            </label>`
        )
        .join("")}
    </div>
    <div class="form-actions">
      <button class="primary-button" type="button" id="wfCalcButton">
        <span class="play-icon">▶</span> Calculate
      </button>
    </div>
  `;

  tabs.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeWfFormula = btn.dataset.id;
      setFormulaEligibility(wfEligibility);
      renderWfFormulaUI();
    });
  });
  document.getElementById("wfCalcButton").addEventListener("click", runWfFormula);
  applyWfDealDefaults();
}

async function runWfFormula() {
  const formula = WF_FORMULAS.find((f) => f.id === activeWfFormula);
  const button = document.getElementById("wfCalcButton");
  const output = document.getElementById("wfFormulaOutput");
  const payload = {};
  formula.fields.forEach((field) => {
    const el = document.getElementById(`wf_${field.id}`);
    payload[field.id] = el.value === "" ? "" : Number(el.value);
  });

  setButtonLoading(button, true);
  try {
    output.innerHTML = "";
    const data = await apiPost(formula.path, payload);
    renderReadableResult(output, data, { title: formula.label });
    showToast(`${formula.label} calculated`);
  } catch (error) {
    output.innerHTML = `<p class="empty-note">${error.message}</p>`;
    showToast(error.message);
  } finally {
    setButtonLoading(button, false, '<span class="play-icon">▶</span> Calculate');
  }
}

setFormulaEligibility(wfEligibility);
renderWfFormulaUI();
initDealSelectors({
  onContextChange() {
    applyWfDealDefaults();
  },
});
