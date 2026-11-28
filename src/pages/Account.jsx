import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { Field, Section } from '../components/ui'

export default function Account() {
  const { t } = useI18n()
  const { profile, role } = useAuth()
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState(null)

  async function change(e) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password: pw })
    setMsg(error ? { type: 'error', text: error.message } : { type: 'ok', text: t('password_changed') })
    if (!error) setPw('')
  }

  return (
    <div className="page">
      <h2>{t('nav_account')}</h2>
      <Section title={profile.full_name || profile.email}>
        <p>{profile.email} · <span className="badge">{t('role_' + role)}</span></p>
      </Section>
      <Section title={t('change_password')}>
        <form className="row gap" onSubmit={change}>
          <Field label={t('new_password')}><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required /></Field>
          <div><button className="btn primary">{t('save')}</button></div>
        </form>
        {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      </Section>
    </div>
  )
}
