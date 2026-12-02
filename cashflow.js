/** Bond Trader cashflow formulas — CF-1 / CF-2 / CF-3. */

const CF_FORMULAS = [
  {
    id: "monthly-interest-universal",
    label: "Monthly Interest",
    path: "/api/cashflow/formulas/monthly-interest-universal",
    fields: [
      { id: "balance_prior", label: "Balance Prior", type: "number", value: 1000000 },
      { id: "coupon_pct", label: "Coupon %", type: "number", value: 5.5 },
    ],
    defaultsFromDeal() {
      const cls = classFieldDefaults();
      if (!cls.balance) return {};
      return {
        balance_prior: cls.balance,
        coupon_pct: cls.coupon_pct,
      };
    },
  },
  {
    id: "floating-rate-coupon-reset",
    label: "Floater Reset",
    path: "/api/cashflow/formulas/floating-rate-coupon-reset",
    fields: [
      { id: "sofr_pct", label: "SOFR %", type: "number", value: 4.5, step: "0.001" },
      { id: "spread_pct", label: "Spread %", type: "number", value: 0.45, step: "0.001" },
      { id: "floor_pct", label: "Floor %", type: "number", value: 0 },
      { id: "cap_pct", label: "Cap %", type: "number", value: 10 },
    ],
    defaultsFromDeal() {
      const t = currentTranche();
      if (!t) return {};
      const parsed = parseRateFormula(t.int_rate_formula);
      return {
        sofr_pct: 4.3,
        spread_pct: parsed.margin_pct ?? t.coupon_pct ?? 0.45,
        floor_pct: parsePctish(t.min_rate_pct) ?? 0,
        cap_pct: parsePctish(t.max_rate_pct) ?? 10,
      };
    },
  },
  {
    id: "accrued-interest",
    label: "Accrued Interest",
    path: "/api/cashflow/formulas/accrued-interest",
    fields: [
      { id: "coupon", label: "Coupon", type: "number", value: 5.5, step: "0.001" },
      { id: "days", label: "Days (d)", type: "number", value: 15 },
    ],
    defaultsFromDeal() {
      const cls = classFieldDefaults();
      return {
        coupon: cls.coupon_pct ?? 5.5,
        days: 15,
      };
    },
  },
];

let activeCfFormula = CF_FORMULAS[0].id;

function cfEligibility() {
  return CF_FORMULAS.find((f) => f.id === activeCfFormula)?.requires || {};
}

function applyCfDealDefaults() {
  const formula = CF_FORMULAS.find((f) => f.id === activeCfFormula);
  if (!formula?.defaultsFromDeal) return;
  applyFieldDefaults("cf_", formula.defaultsFromDeal());
}

function renderCfFormulaUI() {
  const tabs = document.getElementById("cfFormulaTabs");
  const panel = document.getElementById("cfFormulaPanel");
  if (!tabs || !panel) return;

  tabs.innerHTML = CF_FORMULAS.map(
    (f) =>
      `<button type="button" class="tab ${f.id === activeCfFormula ? "active" : ""}" data-id="${f.id}">${f.label}</button>`
  ).join("");

  const formula = CF_FORMULAS.find((f) => f.id === activeCfFormula);
  panel.innerHTML = `
    <div class="form-grid form-grid-3">
      ${formula.fields
        .map(
          (field) => `
            <label>
              <span>${field.label}</span>
              <input id="cf_${field.id}" type="${field.type}" value="${field.value}" ${
                field.step ? `step="${field.step}"` : ""
              } />
            </label>`
        )
        .join("")}
    </div>
    <div class="form-actions">
      <button class="primary-button" type="button" id="cfCalcButton">
        <span class="play-icon">▶</span> Calculate
      </button>
    </div>
  `;

  tabs.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCfFormula = btn.dataset.id;
      setFormulaEligibility(cfEligibility);
      renderCfFormulaUI();
    });
  });
  document.getElementById("cfCalcButton").addEventListener("click", runCfFormula);
  applyCfDealDefaults();
}

async function runCfFormula() {
  const formula = CF_FORMULAS.find((f) => f.id === activeCfFormula);
  const button = document.getElementById("cfCalcButton");
  const output = document.getElementById("cfFormulaOutput");
  const payload = {};
  formula.fields.forEach((field) => {
    const el = document.getElementById(`cf_${field.id}`);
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

setFormulaEligibility(cfEligibility);
renderCfFormulaUI();
initDealSelectors({
  onContextChange() {
    applyCfDealDefaults();
  },
});
