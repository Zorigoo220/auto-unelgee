import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, fmtMoney, fmtDate } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { OWNER_FIELDS, VEHICLE_FIELDS, displayValue } from '../lib/fields'
import { FileGallery, FileUploader, Section, StatusBadge } from '../components/ui'

export default function CaseView() {
  const { id } = useParams()
  const nav = useNavigate()
  const { t } = useI18n()
  const { can, profile } = useAuth()
  const [c, setC] = useState(null)
  const [files, setFiles] = useState([])
  const [reports, setReports] = useState([])
  const [err, setErr] = useState('')

  const load = () => {
    supabase.from('cases').select('*').eq('id', id).single().then(({ data }) => setC(data))
    supabase.from('case_files').select('*').eq('case_id', id).order('created_at').then(({ data }) => setFiles(data || []))
    supabase.from('reports').select('id,report_no,status,final_value,valuation_date').eq('case_id', id).order('created_at').then(({ data }) => setReports(data || []))
  }
  useEffect(load, [id]) // eslint-disable-line

  async function setStatus(status) {
    const { error } = await supabase.from('cases').update({ status }).eq('id', id)
    if (error) setErr(error.message); else load()
  }

  async function startReport() {
    setErr('')
    const { data: s } = await supabase.from('settings').select('value').eq('key', 'valuation').single()
    const { data, error } = await supabase.from('reports').insert({ case_id: id, params: s?.value }).select().single()
    if (error) { setErr(error.message); return }
    await supabase.from('cases').update({ status: 'in_review', assigned_to: profile.id }).eq('id', id)
    nav(`/reports/${data.id}/edit`)
  }

  async function del() {
    if (!confirm(t('confirm_delete'))) return
    const { error } = await supabase.from('cases').delete().eq('id', id)
    if (error) setErr(error.message); else nav('/cases')
  }

  if (!c) return <div className="page">{t('loading')}</div>
  const photos = files.filter((f) => f.kind === 'photo')
  const docs = files.filter((f) => f.kind !== 'photo')
  const canEdit = can.admin || can.appraise || (can.createCase && c.created_by === profile.id && ['draft', 'submitted', 'rejected'].includes(c.status))

  return (
    <div className="page">
      <div className="row between wrap">
        <div>
          <h2>{[c.make, c.model, c.manufacture_year].filter(Boolean).join(' ')} <span className="plate">{c.plate_number}</span></h2>
          <StatusBadge status={c.status} />
        </div>
        <div className="row gap wrap">
          {canEdit && <Link className="btn" to={`/cases/${id}/edit`}>{t('edit')}</Link>}
          {can.appraise && c.status !== 'draft' && <button className="btn primary" onClick={startReport}>{t('start_appraisal')}</button>}
          {can.appraise && ['submitted', 'in_review'].includes(c.status) && <button className="btn ghost" onClick={() => setStatus('rejected')}>{t('reject')}</button>}
          {(can.admin || (c.status === 'draft' && c.created_by === profile.id)) && <button className="btn danger" onClick={del}>{t('delete')}</button>}
        </div>
      </div>
      {err && <div className="alert error">{err}</div>}

      {reports.length > 0 && (
        <Section title={t('nav_reports')}>
          <table>
            <thead><tr><th>{t('report_no')}</th><th>{t('valuation_date')}</th><th>{t('final_value')}</th><th>{t('status')}</th><th /></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/reports/${r.id}`}>{r.report_no}</Link></td>
                  <td>{fmtDate(r.valuation_date)}</td>
                  <td>{fmtMoney(r.final_value)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{can.appraise && (r.status === 'draft' || can.admin) && <Link to={`/reports/${r.id}/edit`}>{t('edit')}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <Section title={t('sec_vehicle')}>
        <dl className="dl3">{VEHICLE_FIELDS.map(([k]) => <div key={k}><dt>{t(k)}</dt><dd>{displayValue(t, k, c[k])}</dd></div>)}</dl>
      </Section>
      <Section title={t('sec_owner')}>
        <dl className="dl3">{OWNER_FIELDS.map(([k]) => <div key={k}><dt>{t(k)}</dt><dd>{displayValue(t, k, c[k])}</dd></div>)}</dl>
        {c.notes && <p><strong>{t('notes')}:</strong> {c.notes}</p>}
      </Section>
      <Section title={`${t('sec_photos')} (${photos.length})`}>
        {can.upload && <FileUploader caseId={id} kind="photo" accept="image/*" label={t('upload_photos')} onUploaded={load} />}
        <FileGallery files={photos} photos canDelete={can.admin} onChange={load} />
      </Section>
      <Section title={`${t('sec_contract')} (${docs.length})`}>
        {can.upload && <FileUploader caseId={id} kind="document" accept=".pdf,.doc,.docx,.xls,.xlsx,image/*" label={t('upload_files')} onUploaded={load} />}
        <FileGallery files={docs} canDelete={can.admin} onChange={load} />
      </Section>
    </div>
  )
}
