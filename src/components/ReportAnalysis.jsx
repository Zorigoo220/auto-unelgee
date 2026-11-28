import { useI18n, fmtMoney, fmtNum, fmtPct } from '../lib/i18n'
import { depreciationCurve, linearRegression } from '../lib/valuation'
import { ChartBox, SERIES } from './ui'

const money = (v) => (v == null ? '' : Math.round(v / 1e6 * 10) / 10 + 'M')

/** Summary + statistics + charts for one valuation result (from computeValuation). */
export default function ReportAnalysis({ v, vehicle, report }) {
  const { t } = useI18n()
  const s = v.stats.adjusted
  const comps = v.comparables

  const reg = linearRegression(comps.map((c) => ({ x: Number(c.mileage), y: Number(c.price) })))
  const kms = comps.map((c) => Number(c.mileage)).filter((x) => !isNaN(x))
  const minKm = Math.min(...kms, Number(vehicle.mileage) || Infinity)
  const maxKm = Math.max(...kms, Number(vehicle.mileage) || 0)

  const curve = depreciationCurve(Number(report.new_price) || null, Math.max(20, (v.age || 0) + 2), v.params)
  const repairCats = ['part', 'labor', 'paint', 'other'].filter((k) => v.repair.byCategory[k] > 0)

  return (
    <>
      <div className="kpis">
        <div className="kpi"><div className="kpi-label">{t('cost_value')}</div><div className="kpi-value">{fmtMoney(v.costValue)}</div></div>
        <div className="kpi"><div className="kpi-label">{t('market_value')}</div><div className="kpi-value">{fmtMoney(v.marketValue)}</div></div>
        <div className="kpi"><div className="kpi-label">{t('repair_total')}</div><div className="kpi-value">{fmtMoney(v.repair.total)}</div></div>
        <div className="kpi hero"><div className="kpi-label">{t('final_value')}</div><div className="kpi-value">{fmtMoney(v.finalValue)}</div></div>
      </div>

      <div className="grid2">
        <div className="card inner">
          <h4>{t('factors')}</h4>
          <table className="kv">
            <tbody>
              <tr><td>{t('age')}</td><td>{v.age ?? '—'}</td></tr>
              <tr><td>{t('f_depr')}</td><td>{fmtNum(v.factors.depreciation, 3)}</td></tr>
              <tr><td>{t('f_mileage')}</td><td>{fmtNum(v.factors.mileage, 3)}</td></tr>
              <tr><td>{t('f_condition')}</td><td>{fmtNum(v.factors.condition, 2)}</td></tr>
              <tr><td>{t('weighted_value')}</td><td>{fmtMoney(v.weighted)} <span className="muted small">({fmtPct(v.params.weight_market, 0)} / {fmtPct(v.params.weight_cost, 0)})</span></td></tr>
            </tbody>
          </table>
        </div>
        <div className="card inner">
          <h4>{t('stats')} — {t('comp_adjusted')}</h4>
          {s.n ? (
            <table className="kv">
              <tbody>
                <tr><td>{t('n')}</td><td>{s.n}</td></tr>
                <tr><td>{t('mean')}</td><td>{fmtMoney(s.mean)}</td></tr>
                <tr><td>{t('median')}</td><td>{fmtMoney(s.median)}</td></tr>
                <tr><td>{t('std')}</td><td>{fmtMoney(s.std)}</td></tr>
                <tr><td>{t('min')} – {t('max')}</td><td>{fmtMoney(s.min)} – {fmtMoney(s.max)}</td></tr>
                <tr><td>{t('q1q3')}</td><td>{fmtMoney(s.q1)} – {fmtMoney(s.q3)}</td></tr>
                <tr><td>{t('cv')}</td><td>{fmtPct(s.cv)}</td></tr>
                <tr><td>{t('ci95')}</td><td>{s.ci95 ? `${fmtMoney(s.ci95[0])} – ${fmtMoney(s.ci95[1])}` : '—'}</td></tr>
                {v.stats.regression_year && <tr><td>{t('slope_year')} (R² {fmtNum(v.stats.regression_year.r2, 2)})</td><td>{fmtMoney(v.stats.regression_year.slope)}</td></tr>}
                {v.stats.regression_mileage && <tr><td>{t('slope_km')} (R² {fmtNum(v.stats.regression_mileage.r2, 2)})</td><td>{fmtMoney(v.stats.regression_mileage.slope * 10000)}</td></tr>}
              </tbody>
            </table>
          ) : <p className="muted">{t('none')}</p>}
        </div>
      </div>

      <div className="grid2 charts">
        <div className="card inner">
          <h4>{t('ch_compose')}</h4>
          <ChartBox label={t('ch_compose')} config={{
            type: 'bar',
            data: {
              labels: [t('cost_value'), t('market_value'), t('weighted_value'), t('repair_total'), t('final_value')],
              datasets: [{ data: [v.costValue, v.marketValue, v.weighted, v.repair.total, v.finalValue], backgroundColor: [SERIES[0], SERIES[2], SERIES[6], SERIES[1], SERIES[5]], borderRadius: 4, maxBarThickness: 48 }],
            },
            options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmtMoney(c.raw) } } }, scales: { y: { ticks: { callback: money } } } },
          }} />
        </div>

        {comps.length > 0 && (
          <div className="card inner">
            <h4>{t('ch_comps')}</h4>
            <ChartBox label={t('ch_comps')} config={{
              type: 'bar',
              data: {
                labels: comps.map((c, i) => c.description || `#${i + 1}`),
                datasets: [
                  { label: t('original_price'), data: comps.map((c) => Number(c.price)), backgroundColor: SERIES[0], borderRadius: 4, maxBarThickness: 32 },
                  { label: t('comp_adjusted'), data: comps.map((c) => c.adjusted), backgroundColor: SERIES[1], borderRadius: 4, maxBarThickness: 32 },
                  { type: 'line', label: t('mean'), data: comps.map(() => s.mean), borderColor: SERIES[2], borderWidth: 2, borderDash: [6, 4], pointRadius: 0 },
                ],
              },
              options: { plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtMoney(c.raw)}` } } }, scales: { y: { ticks: { callback: money } } } },
            }} />
          </div>
        )}

        {comps.length > 0 && (
          <div className="card inner">
            <h4>{t('ch_scatter')}</h4>
            <ChartBox label={t('ch_scatter')} config={{
              type: 'scatter',
              data: {
                datasets: [
                  { label: t('comparables'), data: comps.map((c) => ({ x: Number(c.mileage), y: Number(c.price) })), backgroundColor: SERIES[0], pointRadius: 5 },
                  ...(reg ? [{ type: 'line', label: t('trend'), data: [{ x: minKm, y: reg.predict(minKm) }, { x: maxKm, y: reg.predict(maxKm) }], borderColor: SERIES[2], borderWidth: 2, pointRadius: 0 }] : []),
                  ...(vehicle.mileage && v.marketValue ? [{ label: t('subject'), data: [{ x: Number(vehicle.mileage), y: v.marketValue }], backgroundColor: SERIES[1], pointRadius: 8, pointStyle: 'rectRot' }] : []),
                ],
              },
              options: {
                scales: { x: { type: 'linear', title: { display: true, text: 'km' }, ticks: { callback: (x) => fmtNum(x / 1000) + 'k' } }, y: { ticks: { callback: money } } },
                plugins: { tooltip: { callbacks: { label: (c) => `${fmtNum(c.raw.x)} km · ${fmtMoney(c.raw.y)}` } } },
              },
            }} />
          </div>
        )}

        {repairCats.length > 0 && (
          <div className="card inner">
            <h4>{t('ch_repairs')}</h4>
            <ChartBox label={t('ch_repairs')} config={{
              type: 'doughnut',
              data: {
                labels: repairCats.map((k) => t('cat_' + k)),
                datasets: [{ data: repairCats.map((k) => v.repair.byCategory[k]), backgroundColor: repairCats.map((k) => SERIES[['part', 'labor', 'paint', 'other'].indexOf(k)]), borderWidth: 2 }],
              },
              options: { cutout: '60%', plugins: { tooltip: { callbacks: { label: (c) => `${c.label}: ${fmtMoney(c.raw)} (${fmtPct(c.raw / v.repair.total)})` } } } },
            }} />
          </div>
        )}

        {report.new_price && (
          <div className="card inner">
            <h4>{t('ch_depr')}</h4>
            <ChartBox label={t('ch_depr')} config={{
              type: 'line',
              data: {
                labels: curve.map((c) => c.age),
                datasets: [
                  { label: t('value'), data: curve.map((c) => c.value), borderColor: SERIES[0], backgroundColor: 'rgba(37,125,224,0.12)', fill: true, borderWidth: 2, pointRadius: 0 },
                  { type: 'scatter', label: t('subject'), data: [{ x: v.age, y: v.costValue }], backgroundColor: SERIES[1], pointRadius: 7 },
                ],
              },
              options: {
                scales: { x: { title: { display: true, text: t('age') } }, y: { ticks: { callback: money } } },
                plugins: { tooltip: { callbacks: { label: (c) => fmtMoney(c.raw?.y ?? c.raw) } } },
              },
            }} />
          </div>
        )}
      </div>
    </>
  )
}
