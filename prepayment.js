/** Bond Trader prepayment formulas — PP-1 / PP-2 / PP-3. */

const PP_FORMULAS = [
  {
    id: "cpr-to-smm",
    label: "CPR → SMM",
    path: "/api/prepayment/formulas/cpr-to-smm",
    fields: [
      { id: "cpr", label: "CPR (fraction)", type: "number", value: 0.06, step: "0.001" },
      { id: "as_percent", label: "CPR is percent points?", type: "checkbox", value: false },
    ],
    defaultsFromDeal() {
      return { cpr: 0.06, as_percent: false };
    },
  },
  {
    id: "scheduled-principal-collateral",
    label: "Scheduled Principal",
    path: "/api/prepayment/formulas/scheduled-principal-collateral",
    requires: { collateral: true },
    fields: [
      { id: "balance", label: "Balance (t−1)", type: "number", value: 1000000 },
      { id: "wac_pct", label: "WAC %", type: "number", value: 6 },
      { id: "remaining_term_months", label: "Remaining term n", type: "number", value: 360 },
    ],
    defaultsFromDeal() {
      const pool = currentPool();
      if (!pool) return { remaining_term_months: 360 };
      return {
        balance: pool.balance,
        wac_pct: pool.wac_pct ?? pool.net_rate_pct ?? 6,
        remaining_term_months: pool.remaining_term ?? 360,
      };
    },
  },
  {
    id: "asset-principal-with-smm",
    label: "Asset Principal",
    path: "/api/prepayment/formulas/asset-principal-with-smm",
    requires: { collateral: true },
    fields: [
      { id: "beginning_balance", label: "Beginning Balance", type: "number", value: 1000000 },
      { id: "scheduled_principal", label: "Scheduled Principal", type: "number", value: 1000 },
      { id: "smm", label: "SMM (fraction)", type: "number", value: 0.005, step: "0.0001" },
    ],
    defaultsFromDeal() {
      const pool = currentPool();
      const row = firstScheduleRow();
      return {
        beginning_balance: pool?.balance ?? row?.beginning_bal,
        scheduled_principal: collateralScheduledPrincipal() ?? 1000,
        smm: row?.smm ?? 0.005143,
      };
    },
  },
];

let activePpFormula = PP_FORMULAS[0].id;

function ppEligibility() {
  return PP_FORMULAS.find((f) => f.id === activePpFormula)?.requires || {};
}

function applyPpDealDefaults() {
  const formula = PP_FORMULAS.find((f) => f.id === activePpFormula);
  if (!formula?.defaultsFromDeal) return;
  applyFieldDefaults("pp_", formula.defaultsFromDeal());
}

function renderPpFormulaUI() {
  const tabs = document.getElementById("ppFormulaTabs");
  const panel = document.getElementById("ppFormulaPanel");
  if (!tabs || !panel) return;

  tabs.innerHTML = PP_FORMULAS.map(
    (f) =>
      `<button type="button" class="tab ${f.id === activePpFormula ? "active" : ""}" data-id="${f.id}">${f.label}</button>`
  ).join("");

  const formula = PP_FORMULAS.find((f) => f.id === activePpFormula);
  panel.innerHTML = `
    <div class="form-grid form-grid-3">
      ${formula.fields
        .map((field) => {
          if (field.type === "checkbox") {
            return `
              <label class="checkbox-label">
                <span>${field.label}</span>
                <input id="pp_${field.id}" type="checkbox" ${field.value ? "checked" : ""} />
              </label>`;
          }
          return `
            <label>
              <span>${field.label}</span>
              <input id="pp_${field.id}" type="${field.type}" value="${field.value}" ${
                field.step ? `step="${field.step}"` : ""
              } />
            </label>`;
        })
        .join("")}
    </div>
    <div class="form-actions">
      <button class="primary-button" type="button" id="ppCalcButton">
        <span class="play-icon">▶</span> Calculate
      </button>
    </div>
  `;

  tabs.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activePpFormula = btn.dataset.id;
      setFormulaEligibility(ppEligibility);
      renderPpFormulaUI();
    });
  });
  document.getElementById("ppCalcButton").addEventListener("click", runPpFormula);
  applyPpDealDefaults();
}

async function runPpFormula() {
  const formula = PP_FORMULAS.find((f) => f.id === activePpFormula);
  const button = document.getElementById("ppCalcButton");
  const output = document.getElementById("ppFormulaOutput");
  const payload = {};
  formula.fields.forEach((field) => {
    const el = document.getElementById(`pp_${field.id}`);
    if (field.type === "checkbox") payload[field.id] = el.checked;
    else payload[field.id] = el.value === "" ? "" : Number(el.value);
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

setFormulaEligibility(ppEligibility);
renderPpFormulaUI();
initDealSelectors({
  onContextChange() {
    applyPpDealDefaults();
  },
});
