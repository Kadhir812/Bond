/** Shared Bond Trader API helpers (cashflow / waterfall / prepayment pages). */

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const compactMoney = (value) =>
  "$" +
  (Number(value) / 1_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) +
  "M";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(String(value).slice(0, 10) + "T00:00:00");
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

/** Directory that contains the Bond Trader HTML pages (always ends with /). */
function bondTraderBasePath() {
  const path = window.location.pathname;
  if (path.endsWith(".html")) {
    return path.slice(0, path.lastIndexOf("/") + 1);
  }
  return path.endsWith("/") ? path : `${path}/`;
}

/**
 * Ensure relative CSS/JS/nav links resolve against the Bond-trader folder
 * even when the browser is on a directory URL without index.html.
 */
function ensureBondTraderBaseHref() {
  if (document.querySelector("base[data-bt]")) return;
  const base = document.createElement("base");
  base.href = bondTraderBasePath();
  base.setAttribute("data-bt", "1");
  document.head.prepend(base);
}

/** Back-compat aliases used by shared helpers. */
const analystBasePath = bondTraderBasePath;
const ensureAnalystBaseHref = ensureBondTraderBaseHref;
const fundManagerBasePath = bondTraderBasePath;
const ensureFundManagerBaseHref = ensureBondTraderBaseHref;

function underRemicPath() {
  return window.location.pathname.includes("/REMIC");
}

/**
 * Candidate absolute paths for a logical API path like "/api/waterfall/run".
 * Prefer /REMIC/api/... first (matches the common 5172 / nginx proxy).
 */
function apiUrlCandidates(logicalPath) {
  let path = logicalPath.startsWith("/") ? logicalPath : `/${logicalPath}`;
  // Normalize legacy /prepayment and /waterfall|/cashflow/formulas to /api/...
  if (path.startsWith("/prepayment")) path = `/api${path}`;
  if (path.startsWith("/waterfall/formulas")) path = `/api${path}`;
  if (path.startsWith("/cashflow/formulas")) path = `/api${path}`;

  const candidates = [];
  if (underRemicPath()) {
    candidates.push(`/REMIC${path}`);
    if (path.startsWith("/api/")) {
      // Some proxies strip /REMIC/api → backend sees /api/... already handled by strip middleware
      candidates.push(`/REMIC/api${path}`); // /REMIC/api/api/... (legacy double)
    }
  }
  candidates.push(path);
  return [...new Set(candidates)];
}

async function fetchFirstOk(urls, init = {}) {
  let lastError = null;
  for (const url of urls) {
    try {
      const response = await fetch(url, init);
      let body = null;
      try {
        body = await response.clone().json();
      } catch (_) {
        body = null;
      }
      if (!response.ok) {
        const detail =
          body?.detail || body?.message || `The API returned HTTP ${response.status}`;
        if (response.status === 404) {
          lastError = new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
          continue;
        }
        throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
      }
      return body ?? (await response.json());
    } catch (error) {
      lastError = error;
      const isNetworkError = error instanceof TypeError;
      if (!isNetworkError && !(error.message && /not found|HTTP 404/i.test(error.message))) {
        throw error;
      }
    }
  }
  throw lastError || new Error("API could not be reached");
}

async function apiGet(logicalPath, query = {}) {
  const qs = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs}` : "";
  const urls = apiUrlCandidates(logicalPath).map((u) => `${u}${suffix}`);
  return fetchFirstOk(urls, { method: "GET", headers: { accept: "application/json" } });
}

async function apiPost(logicalPath, payload) {
  const urls = apiUrlCandidates(logicalPath);
  return fetchFirstOk(urls, {
    method: "POST",
    headers: { "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
  });
}

function setButtonLoading(button, loading, idleHtml) {
  if (!button) return;
  if (loading) {
    button.classList.add("loading");
    button.dataset.idleHtml = button.innerHTML;
    button.innerHTML = "<span>●</span> Running…";
    button.disabled = true;
  } else {
    button.classList.remove("loading");
    button.innerHTML = idleHtml || button.dataset.idleHtml || button.innerHTML;
    button.disabled = false;
  }
}

function prettyJson(value) {
  return JSON.stringify(value, null, 2);
}

function humanLabel(key) {
  const labels = {
    month: "Month",
    principal_payment: "Principal Payment",
    month_vector: "Month Vector",
    time_years: "Time (Years)",
    principal_x_time: "Principal × Time",
    wal_contribution: "WAL Contribution",
    payment_date: "Payment Date",
    target_principal: "Target Principal",
    beginning_balance: "Beginning Balance",
    ending_balance: "Ending Balance",
    prior_balance: "Prior Balance",
    coupon_pct: "Coupon",
    monthly_rate_pct: "Monthly Rate",
    accrual_amount: "Accrual Amount",
    accrual: "Accrual",
    cpr: "CPR",
    smm: "SMM",
    scheduled_principal: "Scheduled Principal",
    prepayment: "Prepayment",
    total_principal: "Total Principal",
    date: "Date",
    collateral_balance: "Collateral Balance",
    interest: "Interest",
  };
  if (labels[key]) return labels[key];
  return String(key || "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatProjectionCell(key, value) {
  if (value == null || value === "") return "—";
  if (key === "cpr" && typeof value === "number") {
    return `${value.toFixed(2)}%`;
  }
  if (key === "smm" && typeof value === "number") {
    return `${value.toFixed(5)}%`;
  }
  if (
    (key === "coupon_pct" || key === "monthly_rate_pct") &&
    typeof value === "number"
  ) {
    return `${value.toFixed(2)}%`;
  }
  return formatValue(value);
}

/**
 * Render a projection table with an Excel download control above it.
 * @param {HTMLElement} container
 * @param {object} data
 * @param {{ title?: string, columns: string[], columnLabels?: Record<string,string>, fileName?: string }} opts
 */
function renderProjectionResult(container, data, opts = {}) {
  if (!container) return;
  const months = Array.isArray(data?.months) ? data.months : [];
  const columns = (opts.columns || []).filter((c) =>
    months.some((row) => row[c] != null && row[c] !== "")
  );
  const title = opts.title || data?.formula?.name || "Projection";
  const labelFor = (c) => {
    if (opts.columnLabels && opts.columnLabels[c]) return opts.columnLabels[c];
    if (c === "accrual" && data?.accrual_label) return data.accrual_label;
    if (c === "accrual" && months[0]?.accrual_label) return months[0].accrual_label;
    return humanLabel(c);
  };

  if (!months.length || !columns.length) {
    container.innerHTML = `
      <h3 class="result-title">${title}</h3>
      <p class="empty-note">No monthly projection rows.</p>`;
    return;
  }

  const head = columns.map((c) => `<th>${labelFor(c)}</th>`).join("");
  const body = months
    .map(
      (row) =>
        `<tr>${columns
          .map((c) => `<td>${formatProjectionCell(c, row[c])}</td>`)
          .join("")}</tr>`
    )
    .join("");
  const fileName = opts.fileName || `${String(title).replace(/\s+/g, "_")}_projection`;

  container.innerHTML = `
    <h3 class="result-title">${title}</h3>
    <div class="mini-table">
      <div class="table-toolbar">
        <p class="section-label">Monthly projections</p>
        <button type="button" class="icon-button download-excel" title="Download Excel" aria-label="Download Excel">
          <svg class="download-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
              d="M7.5 17.2a4.2 4.2 0 0 1 .2-8.4 5.5 5.5 0 0 1 10.6 1.5 3.6 3.6 0 0 1 .2 7.1" />
            <path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
              d="M12 10.2v7.2M9.4 14.8 12 17.4l2.6-2.6" />
          </svg>
        </button>
      </div>
      <div class="table-wrap">
        <table data-projection-table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </div>`;

  const btn = container.querySelector(".download-excel");
  if (btn) {
    btn.addEventListener("click", () => {
      downloadRowsAsExcel(months, columns, fileName, labelFor);
      showToast("Excel download started");
    });
  }
}

/** Download rows as an Excel-compatible .xls (SpreadsheetML) file. */
function downloadRowsAsExcel(rows, columns, fileName, labelFor) {
  const escapeXml = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const header = columns
    .map((c) => `<Cell><Data ss:Type="String">${escapeXml(labelFor(c))}</Data></Cell>`)
    .join("");
  const body = rows
    .map((row) => {
      const cells = columns
        .map((c) => {
          const raw = row[c];
          const isNum = typeof raw === "number" && Number.isFinite(raw);
          const shown = isNum ? raw : formatProjectionCell(c, raw);
          return `<Cell><Data ss:Type="${isNum ? "Number" : "String"}">${escapeXml(
            shown
          )}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Projection">
  <Table>
   <Row>${header}</Row>
   ${body}
  </Table>
 </Worksheet>
</Workbook>`;
  const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName || "projection"}.xls`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function formatValue(value) {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "—";
    if (Math.abs(value) >= 1000) return currency.format(value);
    if (Math.abs(value) < 1 && value !== 0) return value.toLocaleString("en-US", { maximumFractionDigits: 8 });
    return value.toLocaleString("en-US", { maximumFractionDigits: 6 });
  }
  return String(value);
}

/** Render calculation / disclosure results as readable rows (no JSON). */
function renderReadableResult(container, data, { title, skipKeys = ["formula", "inputs", "deal", "formulas", "cpr_to_smm"] } = {}) {
  if (!container) return;
  if (data == null) {
    container.innerHTML = `<p class="empty-note">No result yet.</p>`;
    return;
  }
  if (typeof data === "string" || typeof data === "number" || typeof data === "boolean") {
    container.innerHTML = `<div class="result-callout"><strong>${formatValue(data)}</strong></div>`;
    return;
  }

  const skip = new Set(skipKeys);
  const rows = [];
  const tables = [];

  const pushRow = (label, value) => {
    if (value == null || value === "") return;
    if (typeof value === "object") return;
    if (typeof value === "string" && value.length > 80) {
      rows.push(
        `<div class="prose-block"><p class="section-label">${label}</p><p>${value}</p></div>`
      );
      return;
    }
    rows.push(`<div class="pool-row"><span>${label}</span><strong>${formatValue(value)}</strong></div>`);
  };

  // Prefer formula metadata as a short caption
  let caption = title || "";
  if (data.formula && typeof data.formula === "object") {
    caption = data.formula.name || caption;
    if (data.formula.purpose) {
      rows.unshift(
        `<p class="result-purpose">${data.formula.purpose}</p>`
      );
    }
  }

  Object.entries(data).forEach(([key, value]) => {
    if (skip.has(key)) return;
    if (Array.isArray(value)) {
      if (!value.length) return;
      if (typeof value[0] !== "object") {
        rows.push(
          `<div class="pool-row"><span>${humanLabel(key)}</span><strong>${value.map(formatValue).join(", ")}</strong></div>`
        );
        return;
      }
      const cols = Object.keys(value[0]);
      const head = cols.map((c) => `<th>${humanLabel(c)}</th>`).join("");
      const body = value
        .slice(0, 60)
        .map(
          (row) =>
            `<tr>${cols.map((c) => `<td>${formatValue(row[c])}</td>`).join("")}</tr>`
        )
        .join("");
      tables.push(
        `<div class="mini-table"><p class="section-label">${humanLabel(key)}</p><div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></div>`
      );
      return;
    }
    if (value && typeof value === "object") {
      // Flatten one level of simple maps (e.g. yields)
      const simple = Object.values(value).every((v) => v == null || typeof v !== "object");
      if (simple) {
        Object.entries(value).forEach(([k, v]) => pushRow(`${humanLabel(key)} · ${k}`, v));
      } else {
        rows.push(`<p class="section-label" style="margin-top:12px">${humanLabel(key)}</p>`);
        Object.entries(value).forEach(([k, v]) => {
          if (v != null && typeof v !== "object") pushRow(humanLabel(k), v);
        });
      }
      return;
    }
    pushRow(humanLabel(key), value);
  });

  container.innerHTML = `
    ${caption ? `<h3 class="result-title">${caption}</h3>` : ""}
    <div class="readable-results">${rows.join("")}</div>
    ${tables.join("")}
  `;
}

/** Shared deal → calculator autopopulate context. */
const dealContext = {
  dealId: null,
  groups: [],
  allGroups: [],
  allTranches: [],
  groupNumber: null,
  tranches: [],
  trancheName: null,
  pools: [],
  schedule: [],
  balancesSchedule: [],
  balancesIndex: { classes: [], groups: [], schedules: [] },
  /** @type {null | (() => object)} */
  getEligibility: null,
  loading: false,
  _selectorApi: null,
};

function selectedDealId(selectId = "deal") {
  const el = document.getElementById(selectId);
  return el ? String(el.value || "").trim() : "";
}

function selectedGroupNumber(selectId = "group") {
  const el = document.getElementById(selectId);
  return el ? String(el.value || "").trim() : "";
}

function selectedTrancheName(selectId = "tranche") {
  const el = document.getElementById(selectId);
  return el ? String(el.value || "").trim() : "";
}

function parseMoneyish(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const n = Number(String(value).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function parsePctish(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const m = String(value).match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function parsePsaSpeed(value) {
  const n = parsePctish(value);
  return n != null ? n : 100;
}

/** Pull margin / K / floors from int_rate_formula text when present. */
function parseRateFormula(formulaText) {
  const text = String(formulaText || "");
  const out = { margin_pct: null, k_pct: null, sofr_pct: null };
  const margin =
    text.match(/(?:SOFR|LIBOR)[^\d+\-]*([+\-]\s*\d+(?:\.\d+)?)\s*%?/i) ||
    text.match(/([+\-]\s*\d+(?:\.\d+)?)\s*(?:%|bps)?\s*(?:margin)?/i);
  if (margin) {
    let v = Number(margin[1].replace(/\s/g, ""));
    if (/bps/i.test(text) && Math.abs(v) >= 1) v = v / 100;
    out.margin_pct = v;
  }
  const k = text.match(/(?:^|[^\w])(\d+(?:\.\d+)?)\s*%?\s*[-−]\s*(?:SOFR|LIBOR)/i);
  if (k) out.k_pct = Number(k[1]);
  return out;
}

function isZClass(t) {
  const name = String(t?.tranche_name || "").toUpperCase();
  const prin = String(t?.prin_type || "").toUpperCase();
  const intType = String(t?.int_type || "").toUpperCase();
  return (
    /\bZ\b/.test(prin) ||
    /ACCRUAL|Z.?BOND/.test(prin) ||
    /ACCRUAL/.test(intType) ||
    /(^|[^A-Z])Z([^A-Z]|$)/.test(name) ||
    /^(BZ|DZ|LZ|ZD|VD|DV|LV)$/.test(name)
  );
}

function isNotionalClass(t) {
  const prin = String(t?.prin_type || "").toUpperCase();
  const intType = String(t?.int_type || "").toUpperCase();
  const name = String(t?.tranche_name || "").toUpperCase();
  return Boolean(t?.ntl) || /NTL|IO/.test(prin) || intType === "IO" || /IO$|NTL/.test(name);
}

function isFloaterClass(t) {
  const intType = String(t?.int_type || "").toUpperCase();
  const formula = String(t?.int_rate_formula || "").toUpperCase();
  return /FLOAT|SOFR|LIBOR/.test(intType) || /SOFR|LIBOR|FLOAT/.test(formula);
}

function isInverseClass(t) {
  const intType = String(t?.int_type || "").toUpperCase();
  const formula = String(t?.int_rate_formula || "").toUpperCase();
  return /INV/.test(intType) || /[-−]\s*SOFR|SOFR\s*\)/.test(formula) && /MIN|MAX/.test(formula);
}

function isPtClass(t) {
  const prin = String(t?.prin_type || "").toUpperCase();
  return /\bPT\b|PASS.?THROUGH/.test(prin);
}

function currentTranche() {
  const name = dealContext.trancheName || selectedTrancheName();
  if (name) {
    const hit = dealContext.tranches.find(
      (t) => String(t.tranche_name) === String(name)
    );
    if (hit) return hit;
  }
  return dealContext.tranches[0] || null;
}

/**
 * Prefer the currently selected class. Type hints (Z/PAC/floater) only apply
 * when no class is selected yet.
 */
function pickTranche(preferFn) {
  const selected = currentTranche();
  if (dealContext.trancheName && selected) return selected;
  if (typeof preferFn === "function") {
    const preferred = dealContext.tranches.find(preferFn);
    if (preferred) return preferred;
  }
  return selected;
}

function currentPool() {
  return dealContext.pools[0] || null;
}

function currentGroup() {
  const g = dealContext.groupNumber;
  return dealContext.groups.find((x) => String(x.group_number) === String(g)) || dealContext.groups[0] || null;
}

function firstScheduleRow() {
  return dealContext.schedule?.[0] || null;
}

/** Sum of principal-paying class balances in the current group. */
function groupBondBalance() {
  return dealContext.tranches.reduce((sum, t) => {
    if (isNotionalClass(t)) return sum;
    const bal = Number(t.balance);
    return sum + (Number.isFinite(bal) ? bal : 0);
  }, 0);
}

/** Group collateral balance (pools → group_collat_size → bond total). */
function groupCollateralBalance() {
  const fromPools = dealContext.pools.reduce((sum, p) => {
    const bal = Number(p.balance);
    return sum + (Number.isFinite(bal) ? bal : 0);
  }, 0);
  if (fromPools > 0) return fromPools;
  const group = currentGroup();
  const collat = parseMoneyish(group?.group_collat_size);
  if (collat && collat > 0) return collat;
  return groupBondBalance();
}

/** Selected class balance share of group collateral (0–1). */
function classCollateralShare() {
  const t = currentTranche();
  const classBal = Number(t?.balance);
  const groupBal = groupCollateralBalance();
  if (!Number.isFinite(classBal) || classBal <= 0 || !groupBal) return null;
  return classBal / groupBal;
}

/**
 * Scale a group-level schedule amount down to the selected class.
 * Falls back to ~1% of class balance when no schedule row exists.
 */
function classScaledScheduleAmount(field = "total_prin") {
  const t = currentTranche();
  const classBal = Number(t?.balance);
  const row = firstScheduleRow();
  const share = classCollateralShare();
  if (row && row[field] != null && share != null) {
    return Math.round(Number(row[field]) * share * 100) / 100;
  }
  if (Number.isFinite(classBal) && classBal > 0) {
    return Math.round(classBal * 0.01 * 100) / 100;
  }
  return row?.[field] != null ? Number(row[field]) : null;
}

/** Common class-level autopopulate fields from the selected tranche. */
function classFieldDefaults() {
  const t = currentTranche();
  if (!t) return {};
  const bal = Number(t.balance);
  const coupon = t.coupon_pct != null ? Number(t.coupon_pct) : parsePctish(t.fixed_int_rate_pct);
  return {
    balance: Number.isFinite(bal) ? bal : null,
    coupon_pct: Number.isFinite(coupon) ? coupon : null,
    tranche_name: t.tranche_name,
    prin_type: t.prin_type,
    int_type: t.int_type,
  };
}

/** Sorted balances-schedule rows for the selected class (Initial, Feb-2025, …). */
function sortedBalancesSchedule() {
  const rows = Array.isArray(dealContext.balancesSchedule)
    ? dealContext.balancesSchedule
    : [];
  return [...rows].sort(
    (a, b) => Number(a.month_index ?? 0) - Number(b.month_index ?? 0)
  );
}

/**
 * PAC/TAC target principal from scheduled balances:
 * Target_Principal = Target_Balance_t − Target_Balance_(t+1)
 */
function pacTargetsFromSchedule(stepIndex = 0) {
  const sorted = sortedBalancesSchedule();
  if (sorted.length < stepIndex + 2) return null;
  const t0 = parseMoneyish(sorted[stepIndex].targeted_balance);
  const t1 = parseMoneyish(sorted[stepIndex + 1].targeted_balance);
  if (t0 == null || t1 == null) return null;
  const principal = Math.max(0, Math.round((t0 - t1) * 100) / 100);
  return {
    target_balance_t: t0,
    target_balance_t1: t1,
    principal_payment: principal,
    target_principal: principal,
    period: sorted[stepIndex + 1].payment_date || sorted[stepIndex].payment_date,
    formula: `${t0.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} - ${t1.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  };
}

/** First-period scheduled principal for the selected class (balances schedule). */
function scheduledPrincipalPayment() {
  const step = pacTargetsFromSchedule(0);
  return step?.principal_payment ?? null;
}

/** One month of level-payment amortization (matches prepayment scheduled-principal). */
function scheduledAmortizationMonth(balance, wacAnnualPct, remainingTermMonths) {
  const bal = Math.max(0, Number(balance) || 0);
  const n = Math.max(0, Math.trunc(Number(remainingTermMonths) || 0));
  if (bal <= 0 || n <= 0) return { interest: 0, scheduled_principal: 0, ending: 0 };
  const r = Number(wacAnnualPct) / 100 / 12;
  const interest = bal * (Number.isFinite(r) ? r : 0);
  let payment;
  if (!r) payment = bal / n;
  else payment = (bal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
  const scheduled_principal = Math.min(bal, Math.max(0, payment - interest));
  return {
    interest,
    scheduled_principal,
    ending: Math.max(0, bal - scheduled_principal),
  };
}

/** CPR fraction → SMM (matches prepayment cpr-to-smm). */
function cprToSmm(cpr) {
  const raw = Number(cpr);
  if (!Number.isFinite(raw)) return 0;
  const frac = raw > 1 ? raw / 100 : raw;
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, frac)), 1 / 12);
}

/**
 * Collateral scheduled principal via the prepayment scheduled-principal formula
 * (PMT − Interest at gross WAC). Do not use cashflow schedule scheduled_prin —
 * that path amortizes at net rate and disagrees with the Prepayment tab.
 */
function collateralScheduledPrincipal() {
  const pool = currentPool();
  const row = firstScheduleRow();
  const balance = pool?.balance ?? row?.beginning_bal;
  if (balance == null || !Number.isFinite(Number(balance))) return null;
  const rate = pool?.wac_pct ?? pool?.net_rate_pct;
  if (rate == null || !Number.isFinite(Number(rate))) return null;
  const term = pool?.remaining_term ?? 360;
  const { scheduled_principal } = scheduledAmortizationMonth(balance, rate, term);
  return Math.round(scheduled_principal * 100) / 100;
}

/**
 * Collateral prepayment: =(Beg_Balance − Scheduled_Principal) × SMM
 * using formula scheduled principal (WAC), not cashflow net-rate prepay.
 */
function collateralPrepayment() {
  const pool = currentPool();
  const row = firstScheduleRow();
  const beg = pool?.balance ?? row?.beginning_bal;
  const scheduled = collateralScheduledPrincipal();
  if (beg == null || scheduled == null) return null;
  const smm =
    row?.smm != null && Number.isFinite(Number(row.smm))
      ? Number(row.smm)
      : cprToSmm(0.06);
  const after = Math.max(0, Number(beg) - Number(scheduled));
  return Math.round(after * smm * 100) / 100;
}

/** Asset principal amount = Scheduled_Principal + Prepayment (collateral). */
function collateralAssetPrincipal() {
  const scheduled = collateralScheduledPrincipal();
  const prepay = collateralPrepayment();
  if (scheduled == null && prepay == null) return null;
  return Math.round(((scheduled || 0) + (prepay || 0)) * 100) / 100;
}

/**
 * Populate a <select> with deals from GET /api/deals.
 */
async function populateDealSelect(selectId = "deal", preferredDeal = null) {
  const select = document.getElementById(selectId);
  if (!select) return [];
  try {
    let deals = null;
    try {
      deals = await apiGet("/api/deals");
    } catch (_) {
      deals = await apiGet("/api/db/deals");
    }
    const list = Array.isArray(deals) ? deals : deals?.deals || [];
    if (!list.length) {
      select.innerHTML = `<option value="">No deals loaded</option>`;
      return [];
    }
    const preferred =
      preferredDeal ||
      select.dataset.preferred ||
      (list.some((d) => d.deal_id === "5502OC") ? "5502OC" : list[0].deal_id);
    select.innerHTML = list
      .map((d) => {
        const id = d.deal_id || d.id || "";
        const label = d.series_name || d.deal_name || id;
        const extra = d.group_count != null ? ` · ${d.group_count} groups` : "";
        return `<option value="${id}" ${id === preferred ? "selected" : ""}>${id}${
          label && label !== id ? ` — ${label}` : ""
        }${extra}</option>`;
      })
      .join("");
    return list;
  } catch (error) {
    select.innerHTML = `<option value="">Could not load deals</option>`;
    showToast(error.message || "Could not load deals");
    return [];
  }
}

function fillSelect(select, options, { valueKey = "value", labelKey = "label", selected = null, emptyLabel = "—" } = {}) {
  if (!select) return;
  if (!options.length) {
    select.innerHTML = `<option value="">${emptyLabel}</option>`;
    return;
  }
  const pref = selected != null && options.some((o) => String(o[valueKey]) === String(selected))
    ? selected
    : options[0][valueKey];
  select.innerHTML = options
    .map(
      (o) =>
        `<option value="${o[valueKey]}" ${String(o[valueKey]) === String(pref) ? "selected" : ""}>${o[labelKey]}</option>`
    )
    .join("");
}

async function loadGroupsForDeal(dealId) {
  if (!dealId) return [];
  const groups = await apiGet(`/api/deal/${encodeURIComponent(dealId)}/groups`);
  return Array.isArray(groups) ? groups : [];
}

async function loadTranchesForGroup(dealId, groupNumber) {
  if (!dealId || !groupNumber) return [];
  const rows = await apiGet(
    `/api/deal/${encodeURIComponent(dealId)}/group/${encodeURIComponent(groupNumber)}/tranches`
  );
  return Array.isArray(rows) ? rows : [];
}

async function loadPoolsForGroup(dealId, groupNumber) {
  if (!dealId || !groupNumber) return [];
  try {
    const rows = await apiGet(
      `/api/deal/${encodeURIComponent(dealId)}/group/${encodeURIComponent(groupNumber)}/pools`
    );
    return Array.isArray(rows) ? rows : [];
  } catch (_) {
    return [];
  }
}

async function loadSchedulePreview(dealId, groupNumber) {
  if (!dealId) return [];
  const payload = {
    deal: dealId,
    group: groupNumber || null,
    psa: parsePsaSpeed(currentGroup()?.pricing_prepay_speed) || 100,
    mode: "pricing",
    months: 1,
  };
  try {
    let data;
    try {
      data = await apiPost("/api/cashflow/run", payload);
    } catch (_) {
      data = await apiPost("/api/schedule", payload);
    }
    return Array.isArray(data?.schedule) ? data.schedule : [];
  } catch (_) {
    return [];
  }
}

async function loadBalancesScheduleForClass(dealId, className) {
  if (!dealId || !className) return [];
  try {
    const rows = await apiGet(
      `/api/db/deals/${encodeURIComponent(dealId)}/balances-schedules?class_name=${encodeURIComponent(className)}`
    );
    return Array.isArray(rows) ? rows : [];
  } catch (_) {
    try {
      const data = await apiGet(
        `/api/prepayment/targeted-balances?deal=${encodeURIComponent(dealId)}&class=${encodeURIComponent(className)}`
      );
      return Array.isArray(data?.schedule) ? data.schedule : [];
    } catch (__) {
      return [];
    }
  }
}

async function loadBalancesScheduleSummary(dealId) {
  if (!dealId) return { classes: [], groups: [], schedules: [] };
  try {
    const data = await apiGet(
      `/api/db/deals/${encodeURIComponent(dealId)}/balances-schedules/summary`
    );
    return {
      classes: Array.isArray(data?.classes) ? data.classes : [],
      groups: Array.isArray(data?.groups) ? data.groups.map(String) : [],
      schedules: Array.isArray(data?.schedules) ? data.schedules : [],
    };
  } catch (_) {
    return { classes: [], groups: [], schedules: [] };
  }
}

async function loadAllTranchesForDeal(dealId) {
  if (!dealId) return [];
  try {
    const rows = await apiGet(`/api/db/deals/${encodeURIComponent(dealId)}/tranches`);
    if (!Array.isArray(rows)) return [];
    // Normalize to match SPA class params (balance / coupon_pct).
    return rows.map((t) => {
      const bal =
        Number.isFinite(Number(t.balance)) && Number(t.balance) > 0
          ? Number(t.balance)
          : parseMoneyish(t.orig_bal);
      const coupon =
        t.coupon_pct != null
          ? Number(t.coupon_pct)
          : parsePctish(t.fixed_int_rate_pct) ?? parsePctish(t.initial_rate_pct);
      return { ...t, balance: bal, coupon_pct: coupon };
    });
  } catch (_) {
    return [];
  }
}

/** True if tranche name matches a balances-schedule class/token. */
function classHasBalancesSchedule(trancheName) {
  const name = String(trancheName || "").trim().toUpperCase();
  if (!name) return false;
  const idx = dealContext.balancesIndex || { classes: [], schedules: [] };
  if ((idx.classes || []).some((c) => String(c).toUpperCase() === name)) return true;
  return (idx.schedules || []).some((s) => {
    const cls = String(s.class_name || "").toUpperCase();
    const sched = String(s.schedule_name || "").toUpperCase();
    return cls === name || sched.includes(`(${name})`) || sched.split(/\s+/).includes(name);
  });
}

function groupHasBalancesSchedule(groupNumber) {
  const gn = String(groupNumber ?? "");
  const idx = dealContext.balancesIndex || { groups: [], schedules: [] };
  if ((idx.groups || []).map(String).includes(gn)) return true;
  // Group contains a tranche that has a balances schedule
  return (dealContext.allTranches || []).some(
    (t) => String(t.group_number) === gn && classHasBalancesSchedule(t.tranche_name)
  );
}

function groupHasCollateral(group) {
  if (!group) return false;
  if (parseMoneyish(group.group_collat_size) > 0) return true;
  if (parseMoneyish(group.group_deal_size) > 0) return true;
  // Pools are loaded for the active group; for other groups use bond balances.
  const gn = String(group.group_number);
  if (
    String(dealContext.groupNumber) === gn &&
    (dealContext.pools || []).some((p) => Number(p.balance) > 0)
  ) {
    return true;
  }
  return (dealContext.allTranches || []).some(
    (t) => String(t.group_number) === gn && (trancheBalance(t) || 0) > 0 && !isNotionalClass(t)
  );
}

/**
 * Resolve eligibility rules from the active formula (pages set getEligibility).
 * Supported flags:
 *   balancesSchedule, zClass, floaterClass, notionalClass, classBalance, collateral
 */
function currentEligibility() {
  if (typeof dealContext.getEligibility === "function") {
    return dealContext.getEligibility() || {};
  }
  return {};
}

function trancheBalance(t) {
  if (!t) return null;
  const bal = Number(t.balance);
  if (Number.isFinite(bal) && bal > 0) return bal;
  return parseMoneyish(t.orig_bal);
}

function isTrancheEligible(t, rules = currentEligibility()) {
  if (!t) return false;
  if (rules.balancesSchedule && !classHasBalancesSchedule(t.tranche_name)) return false;
  if (rules.zClass && !isZClass(t)) return false;
  if (rules.floaterClass && !isFloaterClass(t)) return false;
  if (rules.notionalClass && !isNotionalClass(t)) return false;
  if (rules.classBalance) {
    const bal = trancheBalance(t);
    if (bal == null || bal <= 0) return false;
  }
  return true;
}

function isGroupEligible(group, rules = currentEligibility()) {
  if (!group) return false;
  const gn = String(group.group_number);
  if (rules.balancesSchedule && !groupHasBalancesSchedule(gn)) return false;
  if (rules.collateral && !groupHasCollateral(group)) return false;
  // If class-type rules exist, group must contain at least one matching tranche
  const needsClass =
    rules.balancesSchedule ||
    rules.zClass ||
    rules.floaterClass ||
    rules.notionalClass ||
    rules.classBalance;
  if (needsClass) {
    const inGroup = (dealContext.allTranches || []).filter(
      (t) => String(t.group_number) === gn
    );
    if (!inGroup.some((t) => isTrancheEligible(t, rules))) return false;
  }
  return true;
}

/** Apply active formula eligibility to group/class dropdowns (keeps deal). */
function applyEligibilityToSelectors() {
  const api = dealContext._selectorApi;
  if (api && typeof api.refilter === "function") api.refilter();
}

function setFormulaEligibility(getter) {
  dealContext.getEligibility = typeof getter === "function" ? getter : null;
  applyEligibilityToSelectors();
}

function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (!el || value == null || value === "" || Number.isNaN(value)) return;
  if (el.type === "checkbox") {
    el.checked = Boolean(value);
  } else {
    el.value = value;
  }
}

/**
 * Apply a map of fieldId → value onto inputs with a prefix (cf_ / wf_ / pp_).
 */
function applyFieldDefaults(prefix, defaults) {
  if (!defaults) return;
  Object.entries(defaults).forEach(([fieldId, value]) => {
    setInputValue(`${prefix}${fieldId}`, value);
  });
}

/**
 * Wire deal / group / tranche dropdowns and refresh calculator defaults.
 * Filters group/class options by the active formula's eligibility rules.
 * @param {{ onContextChange?: () => void }} opts
 */
async function initDealSelectors(opts = {}) {
  const dealSelect = document.getElementById("deal");
  const groupSelect = document.getElementById("group");
  const trancheSelect = document.getElementById("tranche");
  if (!dealSelect) return;

  const notify = () => {
    if (typeof opts.onContextChange === "function") opts.onContextChange();
  };

  function emptyReason(kind) {
    const rules = currentEligibility();
    const hasRules = rules && Object.keys(rules).some((k) => rules[k]);
    if (!hasRules) return kind === "group" ? "No groups" : "No classes";
    if (rules.balancesSchedule) {
      return kind === "group"
        ? "No groups with balance schedules"
        : "No classes with balance schedules";
    }
    if (rules.zClass) {
      return kind === "group" ? "No groups with Z classes" : "No Z classes";
    }
    if (rules.collateral) {
      return kind === "group" ? "No groups with collateral" : "No classes";
    }
    return kind === "group" ? "No eligible groups" : "No eligible classes";
  }

  async function refreshBalancesForSelectedClass() {
    const dealId = dealContext.dealId;
    const className = dealContext.trancheName || selectedTrancheName();
    dealContext.balancesSchedule = className
      ? await loadBalancesScheduleForClass(dealId, className)
      : [];
  }

  function eligibleGroups() {
    const rules = currentEligibility();
    const all = dealContext.allGroups || [];
    if (!rules || !Object.keys(rules).some((k) => rules[k])) return all;
    return all.filter((g) => isGroupEligible(g, rules));
  }

  function eligibleTranchesInGroup(groupNumber) {
    const rules = currentEligibility();
    const gn = String(groupNumber ?? "");
    const inGroup = (dealContext.allTranches || []).filter(
      (t) => String(t.group_number) === gn
    );
    if (!rules || !Object.keys(rules).some((k) => rules[k])) return inGroup;
    return inGroup.filter((t) => isTrancheEligible(t, rules));
  }

  function fillGroupOptions(preferredGroup) {
    const groups = eligibleGroups();
    dealContext.groups = groups;
    const groupOpts = groups.map((g) => ({
      value: g.group_number,
      label: `Group ${g.group_number}${g.group_collat_size ? ` · ${g.group_collat_size}` : ""}`,
    }));
    const keep =
      preferredGroup != null &&
      groupOpts.some((o) => String(o.value) === String(preferredGroup))
        ? preferredGroup
        : groupOpts[0]?.value;
    fillSelect(groupSelect, groupOpts, {
      selected: keep,
      emptyLabel: emptyReason("group"),
    });
    dealContext.groupNumber = selectedGroupNumber() || null;
    return dealContext.groupNumber;
  }

  function fillTrancheOptions(tranches, preferredName) {
    const trancheOpts = tranches.map((t) => ({
      value: t.tranche_name,
      label: `${t.tranche_name}${t.prin_type ? ` · ${t.prin_type}` : ""}${
        t.coupon_pct != null ? ` · ${t.coupon_pct}%` : ""
      }`,
    }));
    const keep =
      preferredName &&
      trancheOpts.some((o) => String(o.value) === String(preferredName))
        ? preferredName
        : trancheOpts[0]?.value;
    fillSelect(trancheSelect, trancheOpts, {
      selected: keep,
      emptyLabel: emptyReason("class"),
    });
    dealContext.trancheName = selectedTrancheName() || null;
    return dealContext.trancheName;
  }

  async function refreshGroupAndBelow() {
    const dealId = selectedDealId();
    dealContext.dealId = dealId || null;
    dealContext.groups = [];
    dealContext.allGroups = [];
    dealContext.allTranches = [];
    dealContext.groupNumber = null;
    dealContext.tranches = [];
    dealContext.trancheName = null;
    dealContext.pools = [];
    dealContext.schedule = [];
    dealContext.balancesSchedule = [];
    dealContext.balancesIndex = { classes: [], groups: [], schedules: [] };

    if (!dealId) {
      fillSelect(groupSelect, [], { emptyLabel: "Select a deal" });
      fillSelect(trancheSelect, [], { emptyLabel: "Select a deal" });
      notify();
      return;
    }

    dealContext.loading = true;
    try {
      const [groups, allTranches, balancesIndex] = await Promise.all([
        loadGroupsForDeal(dealId),
        loadAllTranchesForDeal(dealId),
        loadBalancesScheduleSummary(dealId),
      ]);
      dealContext.allGroups = groups;
      dealContext.allTranches = allTranches;
      dealContext.balancesIndex = balancesIndex;
      fillGroupOptions(null);
      await refreshTrancheAndPools();
    } catch (error) {
      showToast(error.message || "Could not load groups");
      fillSelect(groupSelect, [], { emptyLabel: "Load failed" });
      fillSelect(trancheSelect, [], { emptyLabel: "Load failed" });
      notify();
    } finally {
      dealContext.loading = false;
    }
  }

  async function refreshTrancheAndPools() {
    const dealId = dealContext.dealId;
    const groupNumber = selectedGroupNumber();
    dealContext.groupNumber = groupNumber || null;
    dealContext.tranches = [];
    dealContext.trancheName = null;
    dealContext.pools = [];
    dealContext.schedule = [];
    dealContext.balancesSchedule = [];

    if (!dealId || !groupNumber) {
      fillSelect(trancheSelect, [], {
        emptyLabel: dealId ? emptyReason("class") : "Select a group",
      });
      notify();
      return;
    }

    try {
      const eligible = eligibleTranchesInGroup(groupNumber);
      const [pools, schedule] = await Promise.all([
        loadPoolsForGroup(dealId, groupNumber),
        loadSchedulePreview(dealId, groupNumber),
      ]);
      dealContext.tranches = eligible;
      dealContext.pools = pools;
      dealContext.schedule = schedule;
      fillTrancheOptions(eligible, null);
      await refreshBalancesForSelectedClass();
      notify();
    } catch (error) {
      showToast(error.message || "Could not load classes");
      fillSelect(trancheSelect, [], { emptyLabel: "Load failed" });
      notify();
    }
  }

  /**
   * Re-apply formula eligibility without reloading deal data.
   * Keeps current group/class when still eligible.
   */
  async function refilter() {
    if (!dealContext.dealId) return;
    const prevGroup = dealContext.groupNumber || selectedGroupNumber();
    const prevClass = dealContext.trancheName || selectedTrancheName();
    const nextGroup = fillGroupOptions(prevGroup);
    if (!nextGroup) {
      dealContext.tranches = [];
      dealContext.trancheName = null;
      dealContext.pools = [];
      dealContext.schedule = [];
      dealContext.balancesSchedule = [];
      fillSelect(trancheSelect, [], { emptyLabel: emptyReason("class") });
      notify();
      return;
    }
    if (String(nextGroup) !== String(prevGroup)) {
      await refreshTrancheAndPools();
      return;
    }
    const eligible = eligibleTranchesInGroup(nextGroup);
    dealContext.tranches = eligible;
    fillTrancheOptions(eligible, prevClass);
    await refreshBalancesForSelectedClass();
    notify();
  }

  dealContext._selectorApi = { refilter, refreshGroupAndBelow, refreshTrancheAndPools };

  await populateDealSelect("deal");
  dealSelect.addEventListener("change", () => {
    refreshGroupAndBelow();
  });
  if (groupSelect) {
    groupSelect.addEventListener("change", () => {
      refreshTrancheAndPools();
    });
  }
  if (trancheSelect) {
    trancheSelect.addEventListener("change", async () => {
      dealContext.trancheName = selectedTrancheName() || null;
      dealContext.loading = true;
      try {
        await refreshBalancesForSelectedClass();
      } finally {
        dealContext.loading = false;
      }
      notify();
    });
  }

  await refreshGroupAndBelow();
}

ensureFundManagerBaseHref();
