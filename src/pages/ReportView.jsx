import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, fmtMoney, fmtDate } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { computeValuation, repairLineTotal, adjustComparable } from '../lib/valuation'
import { OWNER_FIELDS, VEHICLE_FIELDS, displayValue } from '../lib/fields'
import { FileGallery, StatusBadge } from '../components/ui'
import ReportAnalysis from '../components/ReportAnalysis'
import { downloadCsv } from '../lib/workspace'

export default function ReportView() {
  const { id } = useParams()
  const { t, lang } = useI18n()
  const { can } = useAuth()
  const [d, setD] = useState(null)
  const [loadError,setLoadError] = useState(null)

  useEffect(() => {
    let active = true
    setD(null); setLoadError(null)
    ;(async () => {
      try {
        const result = await supabase.from('reports').select('*, cases(*), appraiser:profiles!reports_appraiser_id_fkey(full_name)').eq('id', id).single()
        if (result.error || !result.data?.cases) throw new Error(result.error?.message || 'Report unavailable')
        const r = result.data
        const [comps, reps, files, brand] = await Promise.all([
          supabase.from('comparables').select('*').eq('report_id', id).order('created_at'),
          supabase.from('repair_items').select('*').eq('report_id', id).order('created_at'),
          supabase.from('case_files').select('*').eq('case_id', r.case_id).eq('kind', 'photo').order('created_at'),
          supabase.from('settings').select('value').eq('key', 'branding').maybeSingle(),
        ])
        const error = comps.error || reps.error || files.error || brand.error
        if(error) throw new Error(error.message)
        if(active) setD({r,comps:comps.data || [],reps:reps.data || [],photos:files.data || [],brand:brand.data?.value || {}})
      } catch(error) { if(active) setLoadError(error.message || 'Report unavailable') }
    })()
    return () => { active = false }
  }, [id])

  const v = useMemo(() => d && computeValuation({ vehicle: d.r.cases, report: d.r, comparables: d.comps, repairs: d.reps, params: d.r.params }), [d])
  if (loadError) return <div className="page"><div role="alert" className="alert error">{lang==='mn'?'Тайланг бүрэн ачаалж чадсангүй.':'Could not load the complete report.'} {loadError}</div><Link to="/reports">{t('back')}</Link></div>
  if (!d) return <div className="page">{t('loading')}</div>
  const { r, comps, reps, photos, brand } = d
  const c = r.cases
  const subject = { year: c.manufacture_year, mileage: c.mileage }

  function exportCsv() {
    const rows = [[t('report'), r.report_no], [t('final_value'), r.final_value ?? v.finalValue], [], [t('r_category'), t('r_name'), t('r_qty'), t('r_unit'), t('r_hours'), t('r_total')], ...reps.map(x => [t('cat_' + x.category), x.name, x.qty, x.unit_price, x.labor_hours, repairLineTotal(x,v.params)]), [], [t('comp_desc'), t('comp_year'), t('comp_mileage'), t('comp_price'), t('comp_adjusted'), t('comp_source')], ...comps.map(x => [x.description,x.year,x.mileage,x.price,adjustComparable(x,subject,v.params),x.source])]
    downloadCsv(r.report_no || 'report', rows)
  }

  return (
    <div className="page report-doc">
      <div className="row between no-print">
        <Link to={`/cases/${c.id}`}>← {t('back')}</Link>
        <div className="row gap wrap">
          {can.appraise && (r.status === 'draft' || can.admin) && <Link className="btn" to={`/reports/${id}/edit`}>{t('edit')}</Link>}
          <button className="btn" onClick={exportCsv}>{lang === 'mn' ? 'Excel-д нээх CSV' : 'Export CSV'}</button>
          <button className="btn primary" onClick={() => window.print()}>🖨 {t('print')}</button>
        </div>
      </div>

      <header className="report-head">
        <div className="brand-slot">
          {brand.logo_url ? <img src={brand.logo_url} alt="logo" className="logo-img" /> : <div className="logo-ph">LOGO</div>}
          <div>
            <strong>{brand.company_name || t('app_name')}</strong>
            {brand.address && <div className="small">{brand.address}</div>}
            {brand.phone && <div className="small">{brand.phone}</div>}
          </div>
        </div>
        <div className="report-meta">
          <div className="report-no">№ {r.report_no}</div>
          <div>{t('valuation_date')}: {fmtDate(r.valuation_date)}</div>
          <StatusBadge status={r.status} />
        </div>
      </header>
      <h1 className="report-title">{t('print_header')}</h1>

      <section className="card">
        <h3>{t('sec_vehicle')}</h3>
        <dl className="dl3">{VEHICLE_FIELDS.map(([k]) => <div key={k}><dt>{t(k)}</dt><dd>{displayValue(t, k, c[k])}</dd></div>)}</dl>
      </section>
      <section className="card">
        <h3>{t('sec_owner')}</h3>
        <dl className="dl3">{OWNER_FIELDS.map(([k]) => <div key={k}><dt>{t(k)}</dt><dd>{displayValue(t, k, c[k])}</dd></div>)}</dl>
      </section>

      {photos.length > 0 && <section className="card"><h3>{t('sec_photos')}</h3><FileGallery files={photos} photos /></section>}

      <section className="card">
        <h3>{t('comparables')}</h3>
        {comps.length ? (
          <table>
            <thead><tr><th>#</th><th>{t('comp_desc')}</th><th>{t('comp_year')}</th><th>{t('comp_mileage')}</th><th>{t('comp_price')}</th><th>{t('comp_adjusted')}</th><th>{t('comp_source')}</th></tr></thead>
            <tbody>{comps.map((x, i) => (
              <tr key={x.id}><td>{i + 1}</td><td>{x.description}</td><td>{x.year}</td><td className="num">{x.mileage?.toLocaleString('en-US')}</td><td className="num">{fmtMoney(x.price)}</td><td className="num">{fmtMoney(adjustComparable(x, subject, v.params))}</td><td>{x.source}</td></tr>
            ))}</tbody>
          </table>
        ) : <p className="muted">{t('none')}</p>}
      </section>

      <section className="card">
        <h3>{t('repairs')}</h3>
        {reps.length ? (
          <table>
            <thead><tr><th>#</th><th>{t('r_category')}</th><th>{t('r_name')}</th><th>{t('r_qty')}</th><th>{t('r_unit')}</th><th>{t('r_hours')}</th><th>{t('r_total')}</th></tr></thead>
            <tbody>{reps.map((x, i) => (
              <tr key={x.id}><td>{i + 1}</td><td>{t('cat_' + x.category)}</td><td>{x.name}</td><td className="num">{x.qty}</td><td className="num">{fmtMoney(x.unit_price)}</td><td className="num">{x.labor_hours}</td><td className="num">{fmtMoney(repairLineTotal(x, v.params))}</td></tr>
            ))}</tbody>
            <tfoot>
              <tr><td colSpan={6}>{t('parts_total')}</td><td className="num">{fmtMoney(v.repair.parts)}</td></tr>
              <tr><td colSpan={6}>{t('labor_total')}</td><td className="num">{fmtMoney(v.repair.labor)}</td></tr>
              <tr><td colSpan={6}><strong>{t('repair_total')}</strong></td><td className="num"><strong>{fmtMoney(v.repair.total)}</strong></td></tr>
            </tfoot>
          </table>
        ) : <p className="muted">{t('none')}</p>}
      </section>

      <section className="card">
        <h3>{t('stats')}</h3>
        <ReportAnalysis v={v} vehicle={c} report={r} />
      </section>

      <section className="card">
        <h3>{t('conclusion')}</h3>
        <p className="final-line">{t('final_value')}: <strong>{fmtMoney(r.final_value ?? v.finalValue)}</strong></p>
        {r.conclusion && <p style={{ whiteSpace: 'pre-wrap' }}>{r.conclusion}</p>}
        <p className="muted small">{t('disclaimer')}</p>
        <div className="signature">
          <div>{t('prepared_by')}: <strong>{r.appraiser?.full_name || ''}</strong></div>
          <div>{t('signature')}: ____________________</div>
          <div className="stamp-slot">{brand.stamp_url ? <img src={brand.stamp_url} alt="stamp" /> : <span>{/* stamp placeholder */}</span>}</div>
        </div>
      </section>
    </div>
  )
}
