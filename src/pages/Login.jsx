import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { AppearanceControls, Mark } from '../components/Appearance'
import StudioCanvas from '../components/StudioCanvas'

export default function Login({ langToggle }) {
  const { t,lang } = useI18n()
  const mn=lang==='mn'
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
    <div className="premium-login">
      <section className="login-art no-print">
        <div className="login-art-top"><Mark/><span>AUTO ESTIMATE</span><span className="art-edition">03 / STUDIO</span></div>
        <StudioCanvas material={0} label="Animated chrome material sculpture"/>
        <div className="login-art-copy"><div className="studio-eyebrow">PRECISION / EVIDENCE / VALUE</div><h1>{mn?'Тооцооны нарийвчлал.':'Precision in every'}<br/><span>{mn?'Үнэлгээний шинэ орон зай.':'appraisal.'}</span></h1><p>{mn?'Авто үнэлгээний мэргэжлийн ажлын систем.':'A professional workspace for vehicle appraisal.'}</p></div>
        <div className="login-art-bottom"><span>REALTIME MATERIAL STUDY</span><span>CHROME / GLASS / TITANIUM</span></div>
      </section>
      <section className="login-workspace">
        <div className="login-top-controls">{langToggle}<AppearanceControls/></div>
        <form className="card narrow login-panel" onSubmit={submit}>
          <div className="login-brand"><Mark/><div><span className="page-kicker">AUTO ESTIMATE</span><h2>{t('app_name')}</h2></div></div>
          <h1>{mn?'Нэвтрэх':'Sign in'}</h1>
          <p className="muted">{t('app_tagline')}</p>
        <label>{t('email')}<input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label>
        <label>{t('password')}<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {err && <div className="alert error">{err}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? t('loading') : t('login')}</button>
        </form>
        <div className="login-foot">AUTO ESTIMATE · {mn?'Үнэлгээний систем':'Appraisal workspace'}</div>
      </section>
    </div>
  )
}
