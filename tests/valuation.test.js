import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  depreciationFactor, mileageFactor, adjustComparable, describe, linearRegression,
  computeValuation, repairSummary, DEFAULT_PARAMS as P,
} from '../src/lib/valuation.js'

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`)

test('depreciation: new car keeps full value, then declining balance with floor', () => {
  assert.equal(depreciationFactor(0, P), 1)
  close(depreciationFactor(1, P), 0.85)
  close(depreciationFactor(3, P), 0.85 * 0.9 * 0.9)
  assert.equal(depreciationFactor(40, P), P.residual_floor)
})

test('mileage: average mileage = 1, high mileage lowers, capped', () => {
  close(mileageFactor(75000, 5, P), 1)
  close(mileageFactor(85000, 5, P), 0.97)
  close(mileageFactor(900000, 5, P), 1 - P.mileage_adj_cap)
  close(mileageFactor(0, 5, P), 1 + P.mileage_adj_cap / 2)
})

test('comparable adjustment: older comp adjusted up, higher-km comp adjusted up', () => {
  const adj = adjustComparable({ price: 10_000_000, year: 2015, mileage: 120000 }, { year: 2016, mileage: 100000 }, P)
  close(adj, 10_000_000 * 1.06 * 1.04)
})

test('describe: mean, median, sample std, CI', () => {
  const d = describe([10, 20, 30, 40])
  assert.equal(d.n, 4); assert.equal(d.mean, 25); assert.equal(d.median, 25)
  close(d.std, Math.sqrt(500 / 3))
  assert.ok(d.ci95[0] < 25 && d.ci95[1] > 25)
  assert.deepEqual(describe([]), { n: 0 })
})

test('regression: perfect line', () => {
  const r = linearRegression([{ x: 1, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 7 }])
  close(r.slope, 2); close(r.intercept, 1); close(r.r2, 1)
})

test('repairs: parts + labor hours × rate', () => {
  const r = repairSummary([{ category: 'part', qty: 2, unit_price: 100000, labor_hours: 1 }], P)
  assert.equal(r.parts, 200000); assert.equal(r.labor, P.labor_rate); assert.equal(r.total, 200000 + P.labor_rate)
})

test('full valuation combines market and cost, subtracts repairs, rounds to 1000', () => {
  const v = computeValuation({
    vehicle: { manufacture_year: 2018, mileage: 105000 },
    report: { valuation_date: '2026-06-01', new_price: 80_000_000, condition_grade: 'good' },
    comparables: [{ price: 40e6, year: 2018, mileage: 105000 }, { price: 42e6, year: 2018, mileage: 105000 }],
    repairs: [{ category: 'part', qty: 1, unit_price: 1_000_000, labor_hours: 0 }],
    params: P,
  })
  const cost = 80e6 * depreciationFactor(8, P) * mileageFactor(105000, 8, P)
  const expected = Math.round(((41e6 * 0.6 + cost * 0.4) - 1e6) / 1000) * 1000
  assert.equal(v.finalValue, expected)
  assert.equal(v.stats.adjusted.n, 2)
})
