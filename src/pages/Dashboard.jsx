import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, fmtMoney } from '../lib/i18n'
import { describe } from '../lib/valuation'
import { ChartBox, Kpi, SERIES } from '../components/ui'
import StudioHero, { QuickLinks } from '../components/StudioHero'
import {Link} from 'react-router-dom'

const STATUS = ['draft', 'submitted', 'in_review', 'completed', 'rejected']
const money = (v) => Math.round(v / 1e6) + 'M'

export default function Dashboard() {
  const { t,lang } = useI18n()
  const mn=lang==='mn'
  const [data, setData] = useState(null)
  const [error,setError] = useState(null)
  const year = new Date().getFullYear()

  useEffect(() => {
    let active=true
    setError(null)
    Promise.all([
      supabase.from('cases').select('status,make'),
      supabase.from('reports').select('report_year,valuation_date,final_value,repair_total,status,cases(make)').gte('report_year', year - 1),
    ]).then(([c,r])=>{if(!active)return;if(c.error||r.error)setError(c.error?.message||r.error?.message);else setData({cases:c.data||[],reports:r.data||[]})}).catch(e=>{if(active)setError(e.message)})
    return()=>{active=false}
  }, [year])

  if(error)return <div className="page drive-dashboard"><StudioHero/><QuickLinks/><p className="alert error" role="alert">{error}</p></div>
  if (!data) return <div className="page drive-dashboard"><StudioHero/><QuickLinks/><p>{t('loading')}</p></div>
  const { cases, reports } = data
  const thisYear = reports.filter((r) => r.report_year === year)
  const values = reports.map((r) => Number(r.final_value)).filter((x) => x > 0)
  const valStats = describe(values)
  const repStats = describe(reports.map((r) => Number(r.repair_total)).filter((x) => x > 0))

  // monthly counts for this year
  const months = Array.from({ length: 12 }, (_, i) => i)
  const monthly = months.map((m) => thisYear.filter((r) => new Date(r.valuation_date).getMonth() === m).length)

  // avg value by make (top 8)
  const byMake = {}
  for (const r of reports) {
    const mk = r.cases?.make?.trim(); const val = Number(r.final_value)
    if (!mk || !(val > 0)) continue
    ;(byMake[mk] ||= []).push(val)
  }
  const makes = Object.entries(byMake).map(([k, arr]) => [k, arr.reduce((a, b) => a + b, 0) / arr.length, arr.length]).sort((a, b) => b[2] - a[2]).slice(0, 8)

  // histogram of values
  const bins = 8
  let hist = null
  if (values.length > 1) {
    const lo = Math.min(...values), hi = Math.max(...values), w = (hi - lo) / bins || 1
    const counts = Array(bins).fill(0)
    values.forEach((x) => { counts[Math.min(bins - 1, Math.floor((x - lo) / w))]++ })
    hist = { labels: counts.map((_, i) => `${money(lo + i * w)}–${money(lo + (i + 1) * w)}`), counts }
  }

  const statusCounts = STATUS.map((s) => cases.filter((c) => c.status === s).length)

  return (
    <div className="page drive-dashboard">
      <StudioHero/>
      <QuickLinks/>
      <div className="dashboard-section-heading"><h2>{mn?"Ажлын үзүүлэлт":"Overview"}</h2><span>{year}</span></div>
      <div className="kpis">
        <Kpi label={t('kpi_cases')} value={cases.length} />
        <Kpi label={t('kpi_reports_year')} value={thisYear.length} />
        <Kpi label={t('kpi_avg_value')} value={fmtMoney(valStats.mean)} sub={valStats.n ? `${t('median')}: ${fmtMoney(valStats.median)}` : null} />
        <Kpi label={t('kpi_avg_repair')} value={fmtMoney(repStats.mean)} />
      </div>
      <div className="dashboard-section-heading"><h2>{mn?"Статистик":"Analytics"}</h2><span>{year}</span></div>
      {!cases.length&&!reports.length?<section className="card dashboard-empty"><div className="empty-icon"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 4v16h16M8 15l4-4 3 2 5-6"/></svg></div><h3>{mn?"Одоогоор бүртгэл алга":"No records yet"}</h3><p className="muted">{mn?"Үнэлгээний мэдээлэл бүртгэгдсэнээр статистик энд харагдана.":"Analytics will appear when appraisal records are available."}</p><Link className="btn small" to="/cases">{t("nav_cases")}</Link></section>:<div className="grid2 charts">
        <div className="card inner">
          <h4>{t('ch_monthly')} ({year})</h4>
          <ChartBox label={t('ch_monthly')} config={{
            type: 'bar',
            data: { labels: months.map((m) => String(m + 1)), datasets: [{ data: monthly, backgroundColor: SERIES[0], borderRadius: 4, maxBarThickness: 28 }] },
            options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
          }} />
        </div>
        <div className="card inner">
          <h4>{t('ch_status')}</h4>
          <ChartBox label={t('ch_status')} config={{
            type: 'doughnut',
            data: { labels: STATUS.map((s) => t('st_' + s)), datasets: [{ data: statusCounts, backgroundColor: SERIES.slice(0, 5), borderWidth: 2 }] },
            options: { cutout: '60%' },
          }} />
        </div>
        <div className="card inner">
          <h4>{t('ch_by_make')}</h4>
          {makes.length ? <ChartBox label={t('ch_by_make')} config={{
            type: 'bar',
            data: { labels: makes.map(([k, , n]) => `${k} (${n})`), datasets: [{ data: makes.map(([, v]) => v), backgroundColor: SERIES[2], borderRadius: 4, maxBarThickness: 22 }] },
            options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmtMoney(c.raw) } } }, scales: { x: { ticks: { callback: money } } } },
          }} /> : <p className="muted">{t('none')}</p>}
        </div>
        <div className="card inner">
          <h4>{t('ch_hist')}</h4>
          {hist ? <ChartBox label={t('ch_hist')} config={{
            type: 'bar',
            data: { labels: hist.labels, datasets: [{ data: hist.counts, backgroundColor: SERIES[6], borderRadius: 4, barPercentage: 1, categoryPercentage: 0.95 }] },
            options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
          }} /> : <p className="muted">{t('none')}</p>}
        </div>
      </div>}
    </div>
  )
}
