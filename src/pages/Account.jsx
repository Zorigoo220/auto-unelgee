import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { Field, Section } from '../components/ui'

export default function Account() {
  const { t, lang } = useI18n()
  const { session, profile, role } = useAuth()
  const loginEmail = session.user.email || profile?.email
  const tr = (mn, en) => lang === 'mn' ? mn : en
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [pw, setPw] = useState('')
  const [repeat, setRepeat] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  async function change(e, kind) {
    e.preventDefault()
    if (busy) return
    setMsg(null)
    if (kind === 'password' && (pw.length < 12 || pw !== repeat)) {
      return setMsg({type:'error', text:tr('Нууц үг 12-оос доошгүй тэмдэгттэй, давталттайгаа ижил байна.', 'Use at least 12 characters and matching passwords.')})
    }
    setBusy(true)
    try {
      const {data, error} = await supabase.auth.getUser()
      if (error || !data.user?.email) throw new Error(tr('Дахин нэвтэрнэ үү.', 'Please sign in again.'))
      const next = email.trim().toLowerCase()
      if (kind === 'email' && next === data.user.email.toLowerCase()) throw new Error(tr('Өөр имэйл оруулна уу.', 'Enter a different email.'))
      const check = await supabase.auth.signInWithPassword({email:data.user.email, password:current})
      if (check.error) throw new Error(tr('Одоогийн нууц үг буруу эсвэл баталгаажуулалт амжилтгүй.', 'Current password verification failed.'))
      const result = await supabase.auth.updateUser(kind === 'email' ? {email:next} : {password:pw})
      if (result.error) throw result.error
      setMsg({type:'ok', text:kind === 'email' ? tr('Хүсэлт илгээгдлээ. Supabase-ийн шаардсан имэйл баталгаажуулалтыг гүйцэтгэнэ үү.', 'Request submitted. Complete the required email confirmations.') : t('password_changed')})
      setEmail(''); setPw(''); setRepeat('')
    } catch (err) {
      setMsg({type:'error', text:err.message || tr('Үйлдэл амжилтгүй.', 'Request failed.')})
    } finally {
      setCurrent(''); setBusy(false)
    }
  }

  return (
    <div className="page">
      <h2>{t('nav_account')}</h2>
      <Section title={profile?.full_name || loginEmail}>
        <p>{loginEmail} · <span className="badge">{t('role_' + role)}</span></p>
      </Section>
      <Section title={tr('Бүртгэлийн хамгаалалт', 'Account security')}>
        <Field label={tr('Одоогийн нууц үг', 'Current password')}><input type={show?'text':'password'} autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)} /></Field>
        <label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)} /> {tr('Нууц үг харах', 'Show passwords')}</label>
      </Section>
      <Section title={tr('Нэвтрэх имэйл солих', 'Change login email')}>
        <form onSubmit={e=>change(e,'email')}>
          <Field label={tr('Шинэ имэйл', 'New email')}><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} /></Field>
          <p>{tr('Хандах боломжтой бодит имэйл ашиглана уу. Хуучин имэйлд баталгаажуулалт шаардагдаж болно.', 'Use an accessible email. Confirmation at the old address may also be required.')}</p>
          <button className="btn primary" disabled={busy || !current}>{t('save')}</button>
        </form>
      </Section>
      <Section title={t('change_password')}>
        <form onSubmit={e=>change(e,'password')}>
          <Field label={t('new_password')}><input type={show?'text':'password'} autoComplete="new-password" value={pw} onChange={e=>setPw(e.target.value)} minLength={12} required /></Field>
          <Field label={tr('Шинэ нууц үг давтах', 'Repeat new password')}><input type={show?'text':'password'} autoComplete="new-password" value={repeat} onChange={e=>setRepeat(e.target.value)} minLength={12} required /></Field>
          <button className="btn primary" disabled={busy || !current}>{t('save')}</button>
        </form>
      </Section>
      {msg && <div role="status" className={`alert ${msg.type}`}>{msg.text}</div>}
    </div>
  )
}
