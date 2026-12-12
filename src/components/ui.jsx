import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { useAppearance } from '../lib/appearance'
import { supabase, BUCKET } from '../lib/supabase'
import {
  Chart, BarController, BarElement, LineController, LineElement, PointElement, ScatterController,
  DoughnutController, ArcElement, CategoryScale, LinearScale, Tooltip, Legend, Filler,
} from 'chart.js'

Chart.register(BarController, BarElement, LineController, LineElement, PointElement, ScatterController,
  DoughnutController, ArcElement, CategoryScale, LinearScale, Tooltip, Legend, Filler)

// Validated categorical palette (fixed order, never cycled)
export const SERIES = ['#528ec6', '#c28d66', '#5eaaa1', '#d1b572', '#b49ec8', '#7f9d79', '#8d97bd', '#c77876']

export function ChartBox({ config, height = 260, label }) {
  const ref = useRef(null)
  const {style}=useAppearance()
  useEffect(() => {
    if (!ref.current) return
    const css = getComputedStyle(document.documentElement)
    Chart.defaults.color = css.getPropertyValue('--text-2').trim() || '#666'
    Chart.defaults.borderColor = css.getPropertyValue('--grid').trim() || '#e5e5e5'
    Chart.defaults.font.family = 'inherit'
    const c = new Chart(ref.current, {
      ...config,
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'nearest', intersect: false },
        ...config.options,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } }, ...(config.options?.plugins || {}) },
      },
    })
    return () => c.destroy()
  }, [JSON.stringify(config.data), JSON.stringify(config.options?.scales), style]) // eslint-disable-line
  return <div className="chart" style={{ height }}><canvas ref={ref} role="img" aria-label={label} /></div>
}

export function StatusBadge({ status }) {
  const { t } = useI18n()
  return <span className={`status st-${status}`}>{t('st_' + status)}</span>
}

export function Field({ label, children, wide }) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}</label>
}

export function Section({ title, children, actions }) {
  return (
    <section className="card">
      <div className="row between"><h3>{title}</h3>{actions}</div>
      {children}
    </section>
  )
}

export function Kpi({ label, value, sub }) {
  return <div className="kpi"><div className="kpi-label">{label}</div><div className="kpi-value">{value}</div>{sub && <div className="kpi-sub">{sub}</div>}</div>
}

function useSignedUrls(files) {
  const [urls, setUrls] = useState({})
  useEffect(() => {
    if (!files.length) { setUrls({}); return }
    supabase.storage.from(BUCKET).createSignedUrls(files.map((f) => f.path), 3600).then(({ data }) => {
      const m = {}
      ;(data || []).forEach((d) => { m[d.path] = d.signedUrl })
      setUrls(m)
    })
  }, [files.map((f) => f.id).join(',')]) // eslint-disable-line
  return urls
}

export function FileUploader({ caseId, kind, accept, onUploaded, label }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [drag, setDrag] = useState(false)
  const input = useRef(null)

  async function upload(fileList) {
    setBusy(true); setErr('')
    for (const f of Array.from(fileList)) {
      const safe = f.name.replace(/[^\w.\-]+/g, '_')
      const path = `${caseId}/${kind}/${Date.now()}_${safe}`
      const { error } = await supabase.storage.from(BUCKET).upload(path, f, { contentType: f.type })
      if (error) { setErr(error.message); continue }
      const { error: e2 } = await supabase.from('case_files').insert({ case_id: caseId, kind, path, file_name: f.name, mime: f.type, size: f.size })
      if (e2) setErr(e2.message)
    }
    setBusy(false)
    onUploaded?.()
  }

  return (
    <div
      className={`dropzone ${drag ? 'drag' : ''}`}
      onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files) }}
    >
      <input ref={input} type="file" multiple accept={accept} hidden onChange={(e) => upload(e.target.files)} />
      <strong>{busy ? t('uploading') : label}</strong>
      <div className="muted small">{t('drop_hint')}</div>
      {err && <div className="alert error">{err}</div>}
    </div>
  )
}

export function FileGallery({ files, canDelete, onChange, photos }) {
  const { t } = useI18n()
  const urls = useSignedUrls(files)
  const [zoom, setZoom] = useState(null)

  async function remove(f) {
    if (!confirm(t('confirm_delete'))) return
    await supabase.storage.from(BUCKET).remove([f.path])
    await supabase.from('case_files').delete().eq('id', f.id)
    onChange?.()
  }

  if (!files.length) return <p className="muted">{t('none')}</p>
  if (photos) {
    return (
      <>
        <div className="gallery">
          {files.map((f) => (
            <figure key={f.id}>
              {urls[f.path] ? <img src={urls[f.path]} alt={f.file_name} onClick={() => setZoom(urls[f.path])} /> : <div className="ph" />}
              {canDelete && <button className="x no-print" onClick={() => remove(f)} title={t('delete')}>×</button>}
            </figure>
          ))}
        </div>
        {zoom && <div className="lightbox" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
      </>
    )
  }
  return (
    <ul className="filelist">
      {files.map((f) => (
        <li key={f.id}>
          <a href={urls[f.path]} target="_blank" rel="noreferrer">📄 {f.file_name}</a>
          <span className="muted small"> {(f.size / 1024).toFixed(0)} KB</span>
          {canDelete && <button className="btn ghost small no-print" onClick={() => remove(f)}>{t('delete')}</button>}
        </li>
      ))}
    </ul>
  )
}
