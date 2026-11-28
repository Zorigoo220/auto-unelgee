import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'

export default function Login({ langToggle }) {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const login = email.includes('@') ? email.trim() : `${email.trim()}@auto-unelgee.mn`
    const { error } = await supabase.auth.signInWithPassword({ email: login, password })
    if (error) setErr(t('login_error'))
    setBusy(false)
  }

  return (
    <div className="center-page login-bg">
      <form className="card narrow" onSubmit={submit}>
        <div className="row between">
          <h1 className="logo">🚗 {t('app_name')}</h1>
          {langToggle}
        </div>
        <p className="muted">{t('app_tagline')}</p>
        <label>{t('email')}<input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label>
        <label>{t('password')}<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {err && <div className="alert error">{err}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? t('loading') : t('login')}</button>
      </form>
    </div>
  )
}
