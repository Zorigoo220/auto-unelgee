import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { OPTIONS, OWNER_FIELDS, VEHICLE_FIELDS } from '../lib/fields'
import { Field, FileGallery, FileUploader, Section } from '../components/ui'
import { VinLookup } from '../components/EvidenceTools'

const NUMERIC = new Set(VEHICLE_FIELDS.filter(([, ty]) => ty === 'number').map(([k]) => k))

export default function CaseForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { t } = useI18n()
  const { can } = useAuth()
  const [form, setForm] = useState({ status: 'draft', steering: 'left' })
  const [files, setFiles] = useState([])
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const loadFiles = () => id && supabase.from('case_files').select('*').eq('case_id', id).order('created_at').then(({ data }) => setFiles(data || []))

  useEffect(() => {
    if (!id) return
    supabase.from('cases').select('*').eq('id', id).single().then(({ data }) => data && setForm(data))
    loadFiles()
  }, [id]) // eslint-disable-line

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function payload(extra = {}) {
    const p = { ...form, ...extra }
    for (const k of ['id', 'created_at', 'updated_at', 'created_by']) delete p[k]
    for (const k of Object.keys(p)) {
      if (p[k] === '') p[k] = null
      else if (NUMERIC.has(k) && p[k] != null) p[k] = Number(p[k])
    }
    return p
  }

  async function save(extra) {
    setBusy(true); setMsg(null)
    const body = payload(extra)
    const res = id
      ? await supabase.from('cases').update(body).eq('id', id).select().single()
      : await supabase.from('cases').insert(body).select().single()
    setBusy(false)
    if (res.error) { setMsg({ type: 'error', text: res.error.message }); return null }
    setForm(res.data)
    setMsg({ type: 'ok', text: t('saved') })
    if (!id) nav(`/cases/${res.data.id}/edit`, { replace: true })
    return res.data
  }

  async function submitCase() {
    const d = await save({ status: 'submitted' })
    if (d) nav(`/cases/${d.id}`)
  }

  async function khur() {
    setMsg({ type: 'info', text: t('khur_fetching') })
    const { data, error } = await supabase.functions.invoke('khur-vehicle', { body: { plate_number: form.plate_number, vin: form.vin } })
    if (error || !data?.ok) { setMsg({ type: 'error', text: data?.message || t('khur_not_configured') }); return }
    setForm((f) => ({ ...f, ...data.vehicle, khur_data: data.raw }))
    setMsg({ type: 'ok', text: t('khur_ok') })
  }

  function renderField([k, type]) {
    const v = form[k] ?? ''
    let input
    if (type === 'select') {
      input = (
        <select value={v} onChange={set(k)}>
          <option value="">—</option>
          {OPTIONS[k].map(([val, lbl]) => <option key={val} value={val}>{t(lbl)}</option>)}
        </select>
      )
    } else input = <input type={type} value={v} onChange={set(k)} />
    return <Field key={k} label={t(k)}>{input}</Field>
  }

  const photos = files.filter((f) => f.kind === 'photo')
  const docs = files.filter((f) => f.kind !== 'photo')

  return (
    <div className="page">
      <div className="row between">
        <h2>{id ? `${form.make || ''} ${form.model || ''} ${form.plate_number || ''}` : t('nav_new_case')}</h2>
        <button className="btn ghost" onClick={() => nav(-1)}>{t('back')}</button>
      </div>

      <Section title={t('sec_vehicle')} actions={<button className="btn small" onClick={khur} disabled={!form.plate_number && !form.vin}>⇩ {t('khur_fetch')}</button>}>
        <div className="grid3">{VEHICLE_FIELDS.map(renderField)}</div>
        <VinLookup vin={form.vin} embedded onApply={r=>setForm(f=>({...f,make:f.make||r.make,model:f.model||r.model,trim:f.trim||r.trim||'',engine_cc:f.engine_cc||r.engine_cc||''}))}/>
      </Section>

      <Section title={t('sec_owner')}>
        <div className="grid3">{OWNER_FIELDS.map(renderField)}</div>
      </Section>

      <Section title={t('sec_notes')}>
        <textarea rows={3} value={form.notes || ''} onChange={set('notes')} />
      </Section>

      {id ? (
        <>
          <Section title={`${t('sec_photos')} (${photos.length})`}>
            {can.upload && <FileUploader caseId={id} kind="photo" accept="image/*" label={t('upload_photos')} onUploaded={loadFiles} />}
            <FileGallery files={photos} photos canDelete onChange={loadFiles} />
          </Section>
          <Section title={`${t('sec_contract')} (${docs.length})`}>
            {can.upload && <FileUploader caseId={id} kind="contract" accept=".pdf,.doc,.docx,.xls,.xlsx,image/*" label={t('upload_files')} onUploaded={loadFiles} />}
            <FileGallery files={docs} canDelete onChange={loadFiles} />
          </Section>
        </>
      ) : (
        <p className="muted">{t('save')} → {t('sec_photos')} / {t('sec_contract')}</p>
      )}

      {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <div className="row gap sticky-actions">
        <button className="btn primary" onClick={() => save()} disabled={busy}>{t('save')}</button>
        {id && ['draft', 'rejected'].includes(form.status) && <button className="btn" onClick={submitCase} disabled={busy}>{t('submit_case')} →</button>}
      </div>
    </div>
  )
}
