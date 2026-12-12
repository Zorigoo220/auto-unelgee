// Valuation engine: cost (depreciation) approach + market comparables approach,
// minus repair estimate. All parameters come from the `settings.valuation` row
// so the admin can tune the method later without code changes.

export const DEFAULT_PARAMS = {
  first_year_depreciation: 0.15,
  annual_depreciation: 0.10,
  residual_floor: 0.15,
  expected_km_per_year: 15000,
  mileage_adj_per_1000km: 0.003,
  mileage_adj_cap: 0.25,
  comp_year_adj: 0.06,
  comp_mileage_adj_per_10000km: 0.02,
  weight_market: 0.6,
  weight_cost: 0.4,
  labor_rate: 35000,
  condition_factors: { excellent: 1.05, good: 1.0, fair: 0.9, poor: 0.78, bad: 0.6 },
  deduct_repairs: true,
}

export const CONDITIONS = ['excellent', 'good', 'fair', 'poor', 'bad']

const num = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export const roundTo = (v, step = 1000) => (v == null ? null : Math.round(v / step) * step)

export function vehicleAge(manufactureYear, valuationDate = new Date()) {
  const y = num(manufactureYear)
  if (!y) return null
  const vy = new Date(valuationDate).getFullYear()
  return Math.max(0, vy - y)
}

/** Share of new price retained after `age` years (declining balance with floor). */
export function depreciationFactor(age, p = DEFAULT_PARAMS) {
  if (age == null) return 1
  if (age <= 0) return 1
  const f = (1 - p.first_year_depreciation) * Math.pow(1 - p.annual_depreciation, age - 1)
  return Math.max(f, p.residual_floor)
}

/** Above-average mileage lowers value, below-average raises it (half the cap). */
export function mileageFactor(mileage, age, p = DEFAULT_PARAMS) {
  const km = num(mileage)
  if (km == null) return 1
  const expected = Math.max(1, age ?? 1) * p.expected_km_per_year
  const adj = (-(km - expected) / 1000) * p.mileage_adj_per_1000km
  return 1 + clamp(adj, -p.mileage_adj_cap, p.mileage_adj_cap / 2)
}

export function conditionFactor(grade, p = DEFAULT_PARAMS) {
  return (p.condition_factors && p.condition_factors[grade]) ?? 1
}

/** Adjust a comparable's asking price to the subject vehicle's year and mileage. */
export function adjustComparable(comp, subject, p = DEFAULT_PARAMS) {
  const price = num(comp.price)
  if (price == null) return null
  let f = 1
  const sy = num(subject.year), cy = num(comp.year)
  if (sy && cy) f *= 1 + clamp((sy - cy) * p.comp_year_adj, -0.4, 0.4)
  const sm = num(subject.mileage), cm = num(comp.mileage)
  if (sm != null && cm != null) f *= 1 + clamp(((cm - sm) / 10000) * p.comp_mileage_adj_per_10000km, -0.3, 0.3)
  return price * f
}

export function repairLineTotal(item, p = DEFAULT_PARAMS) {
  return (num(item.qty) ?? 0) * (num(item.unit_price) ?? 0) + (num(item.labor_hours) ?? 0) * p.labor_rate
}

export function repairSummary(items = [], p = DEFAULT_PARAMS) {
  const byCategory = { part: 0, labor: 0, paint: 0, other: 0 }
  let parts = 0, labor = 0
  for (const it of items) {
    const material = (num(it.qty) ?? 0) * (num(it.unit_price) ?? 0)
    const work = (num(it.labor_hours) ?? 0) * p.labor_rate
    byCategory[it.category || 'other'] = (byCategory[it.category || 'other'] || 0) + material + work
    parts += material
    labor += work
  }
  return { total: parts + labor, parts, labor, byCategory }
}

// ---- statistics -----------------------------------------------------------

// two-sided 95% t critical values for df = 1..30
const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131,
  2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042]

function quantile(sorted, q) {
  if (!sorted.length) return null
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

export function describe(values) {
  const xs = values.map(num).filter((v) => v != null)
  const n = xs.length
  if (!n) return { n: 0 }
  const sorted = [...xs].sort((a, b) => a - b)
  const mean = xs.reduce((a, b) => a + b, 0) / n
  const variance = n > 1 ? xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0
  const std = Math.sqrt(variance)
  const t = n > 1 ? (n - 1 <= 30 ? T95[n - 2] : 1.96) : null
  const margin = t ? (t * std) / Math.sqrt(n) : null
  return {
    n, mean, std, min: sorted[0], max: sorted[n - 1],
    median: quantile(sorted, 0.5), q1: quantile(sorted, 0.25), q3: quantile(sorted, 0.75),
    cv: mean ? std / mean : null,
    ci95: margin != null ? [mean - margin, mean + margin] : null,
  }
}

/** Ordinary least squares y = a + b x */
export function linearRegression(points) {
  const pts = points.filter((p) => num(p.x) != null && num(p.y) != null)
  const n = pts.length
  if (n < 2) return null
  const mx = pts.reduce((s, p) => s + p.x, 0) / n
  const my = pts.reduce((s, p) => s + p.y, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (const p of pts) { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2 }
  if (sxx === 0) return null
  const slope = sxy / sxx
  const intercept = my - slope * mx
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy)
  return { slope, intercept, r2, predict: (x) => intercept + slope * x }
}

// ---- full valuation -------------------------------------------------------

export function validWeights({weight_market: m, weight_cost: c}) {
  return [m,c,m+c].every(Number.isFinite) && m >= 0 && c >= 0 && m+c > 0
}

export function weightMessage(lang) {
  return lang === 'mn'
    ? 'Хоёр жинг тэгээс багагүй утгаар оруулна уу. Аль нэг нь тэгээс их байх ёстой.'
    : 'Enter two non-negative weights. At least one must be positive.'
}

export function computeValuation({ vehicle, report, comparables = [], repairs = [], params }) {
  const p = { ...DEFAULT_PARAMS, ...(params || {}) }
  const age = vehicleAge(vehicle.manufacture_year, report.valuation_date || new Date())
  const dep = depreciationFactor(age, p)
  const mil = mileageFactor(vehicle.mileage, age, p)
  const cond = conditionFactor(report.condition_grade || 'good', p)
  const newPrice = num(report.new_price)
  const costValue = newPrice != null ? newPrice * dep * mil * cond : null

  const subject = { year: vehicle.manufacture_year, mileage: vehicle.mileage }
  const adjusted = comparables
    .map((c) => ({ ...c, adjusted: adjustComparable(c, subject, p) }))
    .filter((c) => c.adjusted != null)
  const compStats = describe(adjusted.map((c) => c.adjusted))
  const rawStats = describe(adjusted.map((c) => c.price))
  // market value = adjusted mean, times condition factor (comparables assumed "good")
  const marketValue = compStats.n ? compStats.mean * cond : null

  let weighted = null
  const invalidWeights = !validWeights(p)
  if (!invalidWeights && marketValue != null && costValue != null) {
    const wm = p.weight_market, wc = p.weight_cost, s = wm + wc
    weighted = marketValue * (wm / s) + costValue * (wc / s)
  } else if (!invalidWeights) weighted = marketValue ?? costValue

  const rep = repairSummary(repairs, p)
  const finalValue = weighted == null ? null : Math.max(0, weighted - (p.deduct_repairs ? rep.total : 0))

  const regYear = linearRegression(adjusted.map((c) => ({ x: num(c.year), y: num(c.price) })))
  const regMileage = linearRegression(adjusted.map((c) => ({ x: num(c.mileage), y: num(c.price) })))

  return {
    params: p,
    age, factors: { depreciation: dep, mileage: mil, condition: cond },
    costValue, marketValue, weighted, invalidWeights,
    repair: rep,
    finalValue: finalValue == null ? null : roundTo(finalValue),
    comparables: adjusted,
    stats: {
      adjusted: compStats,
      raw: rawStats,
      regression_year: regYear && { slope: regYear.slope, intercept: regYear.intercept, r2: regYear.r2 },
      regression_mileage: regMileage && { slope: regMileage.slope, intercept: regMileage.intercept, r2: regMileage.r2 },
    },
  }
}

export function depreciationCurve(newPrice, maxAge = 20, p = DEFAULT_PARAMS) {
  const out = []
  for (let a = 0; a <= maxAge; a++) out.push({ age: a, factor: depreciationFactor(a, p), value: newPrice ? newPrice * depreciationFactor(a, p) : null })
  return out
}
