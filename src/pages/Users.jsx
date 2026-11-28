import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { Field, Section } from '../components/ui'

const ROLES = ['admin', 'uploader', 'appraiser', 'viewer', 'pending']

export default function Users() {
  const { t } = useI18n()
  const [rows, setRows] = useState([])
  const [form, setForm] = useState({ email: '', password: '', full_name: '', role: 'uploader' })
  const [msg, setMsg] = useState(null)

  const load = () => supabase.from('profiles').select('*').order('created_at').then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault(); setMsg(null)
    const email = form.email.includes('@') ? form.email.trim() : `${form.email.trim()}@auto-unelgee.mn`
    const { error } = await supabase.rpc('admin_create_user', { p_email: email, p_password: form.password, p_full_name: form.full_name, p_role: form.role })
    if (error) setMsg({ type: 'error', text: error.message })
    else { setMsg({ type: 'ok', text: t('saved') }); setForm({ email: '', password: '', full_name: '', role: 'uploader' }); load() }
  }

  async function update(id, patch) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', id)
    if (error) setMsg({ type: 'error', text: error.message }); else load()
  }

  async function resetPw(id) {
    const pw = prompt(t('new_password') + ' (' + t('min8') + ')')
    if (!pw) return
    const { error } = await supabase.rpc('admin_set_password', { p_user: id, p_password: pw })
    setMsg(error ? { type: 'error', text: error.message } : { type: 'ok', text: t('password_changed') })
  }

  return (
    <div className="page">
      <h2>{t('nav_users')}</h2>
      <Section title={t('add_user')}>
        <form className="grid4" onSubmit={add}>
          <Field label={t('full_name')}><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Field>
          <Field label={t('email')}><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required placeholder="bat / bat@company.mn" /></Field>
          <Field label={t('password')}><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} placeholder={t('min8')} /></Field>
          <Field label={t('role')}>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{ROLES.filter((r) => r !== 'pending').map((r) => <option key={r} value={r}>{t('role_' + r)}</option>)}</select>
          </Field>
          <div><button className="btn primary">{t('add')}</button></div>
        </form>
      </Section>
      {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>{t('full_name')}</th><th>{t('email')}</th><th>{t('role')}</th><th>{t('active')}</th><th>{t('actions')}</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td><select value={u.role} onChange={(e) => update(u.id, { role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{t('role_' + r)}</option>)}</select></td>
                <td><input type="checkbox" checked={u.active} onChange={(e) => update(u.id, { active: e.target.checked })} /></td>
                <td><button className="btn ghost small" onClick={() => resetPw(u.id)}>{t('reset_password')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
