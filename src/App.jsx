import { useState, useEffect } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { useI18n } from './lib/i18n'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Cases from './pages/Cases'
import CaseForm from './pages/CaseForm'
import CaseView from './pages/CaseView'
import ReportEditor from './pages/ReportEditor'
import ReportView from './pages/ReportView'
import Reports from './pages/Reports'
import Users from './pages/Users'
import Settings from './pages/Settings'
import Account from './pages/Account'
import Workspace from './pages/Workspace'
import PartsCatalog from './pages/PartsCatalog'
import MarketBank from './pages/MarketBank'

function LangToggle() {
  const { lang, setLang } = useI18n()
  return (
    <div className="lang-toggle" role="group" aria-label="Language">
      <button className={lang === 'mn' ? 'on' : ''} onClick={() => setLang('mn')}>МН</button>
      <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
    </div>
  )
}

export default function App() {
  const { session, profile, role, can, signOut } = useAuth()
  const { t, lang } = useI18n()
  const [navOpen, setNavOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setNavOpen(false), [location.pathname])

  if (session === undefined) return <div className="center-page">{t('loading')}</div>
  if (!session) return <Login langToggle={<LangToggle />} />
  if (!profile) return <div className="center-page">{t('loading')}</div>
  if (role === 'pending') {
    return (
      <div className="center-page">
        <div className="card narrow">
          <h2>{t('pending_title')}</h2>
          <p>{t('pending_text')}</p>
          <button className="btn" onClick={signOut}>{t('logout')}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <div className="sidebar-header"><div className="brand">🚗 {t('app_name')}</div><button className="btn small mobile-menu" aria-expanded={navOpen} aria-controls="app-nav" onClick={()=>setNavOpen(v=>!v)}>{lang==='mn'?'Цэс':'Menu'} {navOpen?'−':'+'}</button></div>
        <nav id="app-nav" className={navOpen?'nav-open':''}>
          <div className="nav-heading">{lang === 'mn' ? 'ҮНДСЭН' : 'WORKSPACE'}</div>
          <NavLink to="/" end>{t('nav_dashboard')}</NavLink>
          <NavLink to="/cases" end>{t('nav_cases')}</NavLink>
          {can.createCase && <NavLink to="/cases/new">+ {t('nav_new_case')}</NavLink>}
          <div className="nav-heading">{lang === 'mn' ? 'ТАЙЛАН' : 'REPORTS'}</div>
          <NavLink to="/reports">{t('nav_reports')}</NavLink>
          <div className="nav-heading">{lang === 'mn' ? 'БАГАЖУУД' : 'TOOLS'}</div>
          <NavLink to="/tools">{lang === 'mn' ? 'Шуурхай үнэлгээ / VIN' : 'Quick estimate / VIN'}</NavLink>
          <NavLink to="/parts">{lang === 'mn' ? 'Сэлбэгийн сан' : 'Parts catalog'}</NavLink>
          <NavLink to="/market">{lang === 'mn' ? 'Зах зээлийн үнийн сан' : 'Market price bank'}</NavLink>
          {can.admin && <div className="nav-heading">{lang === 'mn' ? 'УДИРДЛАГА' : 'MANAGEMENT'}</div>}
          {can.admin && <NavLink to="/users">{t('nav_users')}</NavLink>}
          {can.admin && <NavLink to="/settings">{t('nav_settings')}</NavLink>}
          <div className="nav-heading">{lang === 'mn' ? 'ХУВИЙН БҮРТГЭЛ' : 'PERSONAL'}</div>
          <NavLink to="/account">{t('nav_account')}</NavLink>
        </nav>
        <div className="sidebar-foot">
          <LangToggle />
          <div className="who">
            <strong>{profile.full_name || session.user.email || profile.email}</strong>
            <span className="badge">{t('role_' + role)}</span>
          </div>
          <button className="btn ghost small" onClick={signOut}>{t('logout')}</button>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/cases" element={<Cases />} />
          <Route path="/cases/new" element={can.createCase ? <CaseForm /> : <Navigate to="/cases" />} />
          <Route path="/cases/:id" element={<CaseView />} />
          <Route path="/cases/:id/edit" element={<CaseForm />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/reports/:id/edit" element={can.appraise ? <ReportEditor /> : <Navigate to="/reports" />} />
          <Route path="/reports/:id" element={<ReportView />} />
          <Route path="/users" element={can.admin ? <Users /> : <Navigate to="/" />} />
          <Route path="/settings" element={can.admin ? <Settings /> : <Navigate to="/" />} />
          <Route path="/account" element={<Account />} />
          <Route path="/tools" element={<Workspace />} />
          <Route path="/parts" element={<PartsCatalog />} />
          <Route path="/market" element={<MarketBank />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  )
}
