import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, fmtMoney } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { weightMessage, CONDITIONS, adjustComparable, computeValuation, repairLineTotal } from '../lib/valuation'
import { Field, Section, StatusBadge } from '../components/ui'
import ReportAnalysis from '../components/ReportAnalysis'
import { MarketEvidence, PartPicker, EstimateAssistant } from '../components/EvidenceTools'
import { compKey } from '../lib/evidence'
const VehicleInspector=lazy(()=>import('./VehicleStudio').then(m=>({default:m.VehicleInspector})))

const blankComp = () => ({ description: '', year: '', mileage: '', price: '', source: '' })
const blankRepair = () => ({ category: 'part', name: '', qty: 1, unit_price: '', labor_hours: 0 })
const strip = (rows, keys) => rows.map((r) => Object.fromEntries(keys.map((k) => [k, r[k] === '' ? null : r[k]])))

export default function ReportEditor() {
  const { id } = useParams()
  return <ReportEditorForm key={id} id={id} />
}

function ReportEditorForm({ id }) {
  const nav = useNavigate()
  const { t, lang } = useI18n()
  const { can } = useAuth()
  const [report, setReport] = useState(null)
  const [vehicle, setVehicle] = useState(null)
  const [comps, setComps] = useState([])
  const [repairs, setRepairs] = useState([])
  const [studioOpen,setStudioOpen] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const mounted = useRef(false)

  useEffect(() => {
    let cancelled = false
    mounted.current = true

    async function load() {
      try {
        const [reportResult, compResult, repairResult] = await Promise.all([
          supabase.from('reports').select('*, cases(*)').eq('id', id).single(),
          supabase.from('comparables').select('*').eq('report_id', id).order('created_at'),
          supabase.from('repair_items').select('*').eq('report_id', id).order('created_at'),
        ])
        if (cancelled) return
        const error = reportResult.error || compResult.error || repairResult.error
        if (error || !reportResult.data?.cases || !Array.isArray(compResult.data) || !Array.isArray(repairResult.data)) {
          setLoadError(error?.message || '')
          return
        }
        const { cases, ...record } = reportResult.data
        setVehicle(cases)
        setComps(compResult.data.length ? compResult.data : [blankComp()])
        setRepairs(repairResult.data)
        setReport(record)
      } catch (error) {
        if (!cancelled) setLoadError(error?.message || '')
      }
    }

    load()
    return () => {
      cancelled = true
      mounted.current = false
    }
  }, [id])

  const v = useMemo(() => report && vehicle && computeValuation({
    vehicle, report, params: report.params,
    comparables: comps.filter((c) => c.price !== '' && c.price != null),
    repairs: repairs.filter((r) => r.name),
  }), [report, vehicle, comps, repairs])

  if (loadError !== null) {
    const title = lang === 'mn' ? 'Тайлангийн мэдээллийг ачаалж чадсангүй.' : 'Could not load the report data.'
    return (
      <div className="page">
        <div role="alert" className="alert error">{title}{loadError && ` ${loadError}`}</div>
      </div>
    )
  }
  if (!report || !vehicle) return <div className="page">{t('loading')}</div>
  const locked = report.status === 'final' && !can.admin

  const setR = (k) => (e) => setReport((r) => ({ ...r, [k]: e.target.value }))
  const updRow = (setter, i, k) => (e) => setter((rows) => rows.map((row, j) => (j === i ? { ...row, [k]: e.target.value } : row)))
  const delRow = (setter, i) => () => setter((rows) => rows.filter((_, j) => j !== i))

  async function save(final = false) {
    if (busy || locked) return
    const invalid = [...comps.filter(c => c.price !== '' && c.price != null).map(c => c.price), ...repairs.filter(r => r.name).flatMap(r => [r.qty, r.unit_price, r.labor_hours])].some(n => n !== '' && n != null && (!Number.isFinite(Number(n)) || Number(n) < 0))
    if (invalid) return setMsg({type:'error', text:lang === 'mn' ? 'Үнэ, тоо хэмжээ, ажлын цаг сөрөг байж болохгүй.' : 'Prices, quantities and hours must be non-negative.'})
    if (report.new_price !== '' && report.new_price != null && (!Number.isFinite(Number(report.new_price)) || Number(report.new_price) < 0)) return setMsg({type:'error',text:lang==='mn'?'Суурь үнэ сөрөг байж болохгүй.':'Base price must be non-negative.'})
    if (final && v.finalValue == null) return setMsg({type:'error',text:lang==='mn'?'Үнэлгээний үр дүн гараагүй байна.':'An estimate is required before finalizing.'})
    if (v.invalidWeights) return setMsg({type: "error", text: weightMessage(lang)})
    if (final && !confirm(t('finalize_confirm'))) return
    setBusy(true); setMsg(null)
    const upd = {
      valuation_date: report.valuation_date, new_price: report.new_price === '' ? null : report.new_price,
      condition_grade: report.condition_grade, conclusion: report.conclusion,
      cost_value: v.costValue, market_value: v.marketValue, repair_total: v.repair.total, final_value: v.finalValue,
      stats: { ...v.stats, factors: v.factors, age: v.age, weighted: v.weighted, repair: v.repair },
      ...(final ? { status: 'final', finalized_at: new Date().toISOString() } : {}),
    }
    // children first (RLS allows edits only while report is draft)
    const deletedComps = await supabase.from('comparables').delete().eq('report_id', id)
    if (deletedComps.error) return fail(deletedComps.error)
    const cRows = strip(comps.filter((c) => c.price !== '' && c.price != null), ['description', 'year', 'mileage', 'price', 'source']).map((c) => ({ ...c, report_id: id }))
    if (cRows.length) { const { error } = await supabase.from('comparables').insert(cRows); if (error) return fail(error) }
    const deletedRepairs = await supabase.from('repair_items').delete().eq('report_id', id)
    if (deletedRepairs.error) return fail(deletedRepairs.error)
    const rRows = strip(repairs.filter((r) => r.name), ['category', 'name', 'qty', 'unit_price', 'labor_hours']).map((r) => ({ ...r, qty: r.qty ?? 0, unit_price: r.unit_price ?? 0, labor_hours: r.labor_hours ?? 0, report_id: id }))
    if (rRows.length) { const { error } = await supabase.from('repair_items').insert(rRows); if (error) return fail(error) }
    const { data, error } = await supabase.from('reports').update(upd).eq('id', id).select().single()
    if (error) return fail(error)
    if (final) await supabase.from('cases').update({ status: 'completed' }).eq('id', vehicle.id)
    setReport(data); setBusy(false); setMsg({ type: 'ok', text: t('saved') })
    if (final && mounted.current) nav(`/reports/${id}`)
  }
  function fail(error) { setBusy(false); setMsg({ type: 'error', text: error.message }) }

  return (
    <div className="page">
      <div className="row between wrap">
        <div>
          <h2>{report.report_no} <StatusBadge status={report.status} /></h2>
          <Link to={`/cases/${vehicle.id}`}>{[vehicle.make, vehicle.model, vehicle.manufacture_year, vehicle.plate_number].filter(Boolean).join(' · ')}</Link>
          <span className="muted"> · {vehicle.mileage ? vehicle.mileage.toLocaleString('en-US') + ' km' : ''}</span>
        </div>
        <Link className="btn" to={`/reports/${id}`}>{t('open_report')}</Link>
      </div>

      <fieldset disabled={locked || busy} className="plain">
        <Section title={t('report')}>
          <div className="grid3">
            <Field label={t('valuation_date')}><input type="date" value={report.valuation_date || ''} onChange={setR('valuation_date')} /></Field>
            <Field label={t('new_price')}><input type="number" min="0" value={report.new_price ?? ''} onChange={setR('new_price')} placeholder="85000000" /></Field>
            <Field label={t('condition_grade')}>
              <select value={report.condition_grade || 'good'} onChange={setR('condition_grade')}>
                {CONDITIONS.map((c) => <option key={c} value={c}>{t('c_' + c)} ({v.params.condition_factors[c]})</option>)}
              </select>
            </Field>
          </div>
        </Section>

        <Section title={t('comparables')} actions={<button className="btn small" onClick={() => setComps((r) => [...r, blankComp()])}>+ {t('add')}</button>}>
          {!locked&&<MarketEvidence vehicle={vehicle} reportId={id} asOf={report.valuation_date} existing={comps} onAdd={r=>setComps(rows=>rows.some(x=>compKey(x)===compKey(r))?rows:[...rows.filter(x=>x.description||x.source||x.price!==''||x.year!==''||x.mileage!==''),r])}/>}
          <div className="table-wrap">
            <table className="edit">
              <thead><tr><th>{t('comp_desc')}</th><th>{t('comp_year')}</th><th>{t('comp_mileage')}</th><th>{t('comp_price')}</th><th>{t('comp_source')}</th><th>{t('comp_adjusted')}</th><th /></tr></thead>
              <tbody>
                {comps.map((c, i) => {
                  const adjusted = adjustComparable(c, { year: vehicle.manufacture_year, mileage: vehicle.mileage }, v.params)
                  return (
                    <tr key={i}>
                      <td><input value={c.description || ''} onChange={updRow(setComps, i, 'description')} placeholder="Toyota Prius 30" /></td>
                      <td><input type="number" min="0" value={c.year ?? ''} onChange={updRow(setComps, i, 'year')} className="w-s" /></td>
                      <td><input type="number" min="0" value={c.mileage ?? ''} onChange={updRow(setComps, i, 'mileage')} className="w-m" /></td>
                      <td><input type="number" min="0" value={c.price ?? ''} onChange={updRow(setComps, i, 'price')} className="w-m" /></td>
                      <td><input value={c.source || ''} onChange={updRow(setComps, i, 'source')} placeholder="unegui.mn" /></td>
                      <td className="num">{fmtMoney(adjusted)}</td>
                      <td><button className="btn ghost small" onClick={delRow(setComps, i)}>×</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title={t('repairs')} actions={<button className="btn small" onClick={() => setRepairs((r) => [...r, blankRepair()])}>+ {t('add')}</button>}>
          {!locked&&<div className="evidence-box"><div className="row between"><h4>{lang==='mn'?'3D кузовын лавлах':'3D body reference'}</h4><button type="button" className="btn small" aria-expanded={studioOpen} onClick={()=>setStudioOpen(v=>!v)}>{studioOpen?(lang==='mn'?'Хаах':'Close'):(lang==='mn'?'3D студи нээх':'Open 3D studio')}</button></div>{studioOpen&&<Suspense fallback={<p>{t('loading')}</p>}><VehicleInspector embedded onAdd={name=>setRepairs(rows=>[...rows,{...blankRepair(),name}])}/></Suspense>}</div>}
          {!locked&&<PartPicker vehicle={vehicle} onAdd={r=>setRepairs(rows=>[...rows.filter(x=>x.name||x.unit_price!==''||Number(x.labor_hours)!==0),r])}/>}
          <div className="table-wrap">
            <table className="edit">
              <thead><tr><th>{t('r_category')}</th><th>{t('r_name')}</th><th>{t('r_qty')}</th><th>{t('r_unit')}</th><th>{t('r_hours')}</th><th>{t('r_total')}</th><th /></tr></thead>
              <tbody>
                {repairs.map((r, i) => (
                  <tr key={i}>
                    <td><select value={r.category} onChange={updRow(setRepairs, i, 'category')}>{['part', 'labor', 'paint', 'other'].map((k) => <option key={k} value={k}>{t('cat_' + k)}</option>)}</select></td>
                    <td><input value={r.name || ''} onChange={updRow(setRepairs, i, 'name')} /></td>
                    <td><input type="number" min="0" value={r.qty ?? ''} onChange={updRow(setRepairs, i, 'qty')} className="w-s" /></td>
                    <td><input type="number" min="0" value={r.unit_price ?? ''} onChange={updRow(setRepairs, i, 'unit_price')} className="w-m" /></td>
                    <td><input type="number" min="0" step="0.5" value={r.labor_hours ?? ''} onChange={updRow(setRepairs, i, 'labor_hours')} className="w-s" /></td>
                    <td className="num">{fmtMoney(repairLineTotal(r, v.params))}</td>
                    <td><button className="btn ghost small" onClick={delRow(setRepairs, i)}>×</button></td>
                  </tr>
                ))}
                {!repairs.length && <tr><td colSpan={7} className="muted">{t('none')}</td></tr>}
              </tbody>
              <tfoot>
                <tr><td colSpan={5}>{t('parts_total')} / {t('labor_total')} ({fmtMoney(v.params.labor_rate)}/h)</td><td className="num">{fmtMoney(v.repair.parts)} / {fmtMoney(v.repair.labor)}</td><td /></tr>
                <tr><td colSpan={5}><strong>{t('repair_total')}</strong></td><td className="num"><strong>{fmtMoney(v.repair.total)}</strong></td><td /></tr>
              </tfoot>
            </table>
          </div>
        </Section>

        <Section title={t('conclusion')}>
          {!locked&&<EstimateAssistant vehicle={vehicle} report={report} comps={comps} valuation={v} onApply={text=>setReport(r=>({...r,conclusion:[r.conclusion,text].filter(Boolean).join('\n\n')}))}/>}
          <textarea rows={4} value={report.conclusion || ''} onChange={setR('conclusion')} />
        </Section>
      </fieldset>

      <Section title={t('stats')}>
        <ReportAnalysis v={v} vehicle={vehicle} report={report} />
      </Section>

      {v.invalidWeights && <div role="alert" className="alert error">{weightMessage(lang)}</div>}
      {!v.invalidWeights && msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      {!locked && (
        <div className="row gap sticky-actions">
          <button className="btn primary" onClick={() => save(false)} disabled={busy}>{t('save')}</button>
          {report.status === 'draft' && <button className="btn" onClick={() => save(true)} disabled={busy}>✓ {t('finalize')}</button>}
        </div>
      )}
    </div>
  )
}
