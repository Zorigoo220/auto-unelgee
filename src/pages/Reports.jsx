import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, fmtMoney, fmtDate } from '../lib/i18n'
import { StatusBadge } from '../components/ui'
import { downloadCsv } from '../lib/workspace'

export default function Reports() {
  const { t, lang } = useI18n()
  const [rows, setRows] = useState(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const [q, setQ] = useState('')
  const [status,setStatus] = useState('')
  const [error,setError] = useState(null)

  useEffect(() => {
    let active = true
    setRows(null); setError(null)
    supabase.from('reports').select('id,report_no,report_seq,status,valuation_date,final_value,repair_total,cases(make,model,plate_number,manufacture_year)')
      .eq('report_year', year).order('report_seq', { ascending: false }).then(({ data,error }) => {if(active){setError(error?.message || null);setRows(data || [])}}).catch(e=>{if(active){setError(e.message);setRows([])}})
    return ()=>{active=false}
  }, [year])

  const years = []; for (let y = new Date().getFullYear(); y >= 2024; y--) years.push(y)
  const filtered = (rows || []).filter(r=>!status || r.status===status).filter((r) => !q || `${r.report_no} ${r.cases?.make} ${r.cases?.model} ${r.cases?.plate_number}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="page">
      <div className="row between"><h2>{t('nav_reports')}</h2><button className="btn small" disabled={!filtered.length || !!error} onClick={()=>downloadCsv('reports-'+year,[[t('report_no'),t('make'),t('model'),t('plate_number'),t('valuation_date'),t('repair_total'),t('final_value'),t('status')],...filtered.map(r=>[r.report_no,r.cases?.make,r.cases?.model,r.cases?.plate_number,r.valuation_date,r.repair_total,r.final_value,t('st_'+r.status)])])}>{lang==='mn'?'CSV татах':'Export CSV'}</button></div>
      <div className="row gap filters">
        <input placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y}>{y}</option>)}</select>
        <select aria-label={t('status')} value={status} onChange={e=>setStatus(e.target.value)}><option value="">{t('all')}</option>{['draft','final'].map(s=><option key={s} value={s}>{t('st_'+s)}</option>)}</select>
        {rows && !error && <span className="muted small">{filtered.length} / {rows.length}</span>}
      </div>
      {error ? <div role="alert" className="alert error">{error}</div> : !rows ? <p>{t('loading')}</p> : (
        <div className="table-wrap card">
          <table>
            <thead><tr><th>{t('report_no')}</th><th>{t('make')} / {t('model')}</th><th>{t('plate_number')}</th><th>{t('valuation_date')}</th><th>{t('repair_total')}</th><th>{t('final_value')}</th><th>{t('status')}</th></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/reports/${r.id}`}><strong>{r.report_no}</strong></Link></td>
                  <td>{[r.cases?.make, r.cases?.model, r.cases?.manufacture_year].filter(Boolean).join(' ')}</td>
                  <td>{r.cases?.plate_number}</td>
                  <td>{fmtDate(r.valuation_date)}</td>
                  <td className="num">{fmtMoney(r.repair_total)}</td>
                  <td className="num">{fmtMoney(r.final_value)}</td>
                  <td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={7} className="muted">{t('none')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
