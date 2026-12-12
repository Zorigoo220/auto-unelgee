import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, fmtDate } from '../lib/i18n'
import { StatusBadge } from '../components/ui'

const STATUSES = ['draft', 'submitted', 'in_review', 'completed', 'rejected']

export default function Cases() {
  const { t } = useI18n()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [error,setError] = useState(null)

  useEffect(() => {
    let active = true
    setRows(null); setError(null)
    let query = supabase.from('cases').select('id,status,plate_number,vin,make,model,manufacture_year,owner_name,created_at,reports(report_no)').order('created_at', { ascending: false }).limit(500)
    if (st) query = query.eq('status', st)
    query.then(({data,error})=>{if(active){setError(error?.message || null);setRows(data || [])}})
    return ()=>{active=false}
  }, [st])

  const filtered = (rows || []).filter((r) => !q || [r.plate_number, r.vin, r.make, r.model, r.owner_name, ...(r.reports || []).map((x) => x.report_no)]
    .filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="page">
      <h2>{t('nav_cases')}</h2>
      <div className="row gap filters">
        <input placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">{t('all')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t('st_' + s)}</option>)}
        </select>
      </div>
      {error ? <div role="alert" className="alert error">{error}</div> : !rows ? <p>{t('loading')}</p> : (
        <div className="table-wrap card">
          <table>
            <thead><tr><th>{t('plate_number')}</th><th>{t('make')} / {t('model')}</th><th>{t('manufacture_year')}</th><th>{t('owner_name')}</th><th>{t('report_no')}</th><th>{t('status')}</th><th>{t('created')}</th></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/cases/${r.id}`}>{r.plate_number || r.vin || '—'}</Link></td>
                  <td>{[r.make, r.model].filter(Boolean).join(' ') || '—'}</td>
                  <td>{r.manufacture_year || '—'}</td>
                  <td>{r.owner_name || '—'}</td>
                  <td>{(r.reports || []).map((x) => x.report_no).join(', ') || '—'}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{fmtDate(r.created_at)}</td>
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
