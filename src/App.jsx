import { useState, useEffect, useRef, lazy, Suspense } from 'react'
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
import { useAppearance } from './lib/appearance'
import { AppearanceControls, Mark, LineIcon } from './components/Appearance'
const VehicleStudio=lazy(()=>import('./pages/VehicleStudio'))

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
  const {motion}=useAppearance()
  const surface=useRef(null)
  useEffect(() => setNavOpen(false), [location.pathname])
  useEffect(()=>{if(motion&&surface.current?.animate){const a=surface.current.animate([{opacity:.68,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:210,easing:'cubic-bezier(.22,.61,.36,1)'});return()=>a.cancel()}},[location.pathname,motion])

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
        <div className="sidebar-header"><div className="brand premium-brand"><Mark/><div><strong>{t('app_name')}</strong><span>AUTO ESTIMATE</span></div></div><button className="btn small mobile-menu" aria-expanded={navOpen} aria-controls="app-nav" onClick={()=>setNavOpen(v=>!v)}>{lang==='mn'?'Цэс':'Menu'} {navOpen?'−':'+'}</button></div>
        <nav id="app-nav" className={navOpen?'nav-open':''}>
          <div className="nav-heading">{lang === 'mn' ? 'ҮНДСЭН' : 'WORKSPACE'}</div>
          <NavLink to="/" end><LineIcon name="dashboard"/>{t('nav_dashboard')}</NavLink>
          <NavLink to="/cases" end><LineIcon name="cases"/>{t('nav_cases')}</NavLink>
          {can.createCase && <NavLink to="/cases/new"><LineIcon name="plus"/>{t('nav_new_case')}</NavLink>}
          <div className="nav-heading">{lang === 'mn' ? 'ТАЙЛАН' : 'REPORTS'}</div>
          <NavLink to="/reports"><LineIcon name="reports"/>{t('nav_reports')}</NavLink>
          <div className="nav-heading">{lang === 'mn' ? 'БАГАЖУУД' : 'TOOLS'}</div>
          <NavLink to="/tools"><LineIcon name="tools"/>{lang === 'mn' ? 'Шуурхай үнэлгээ / VIN' : 'Quick estimate / VIN'}</NavLink>
          <NavLink to="/parts"><LineIcon name="parts"/>{lang === 'mn' ? 'Сэлбэгийн сан' : 'Parts catalog'}</NavLink>
          <NavLink to="/market"><LineIcon name="market"/>{lang === 'mn' ? 'Зах зээлийн үнийн сан' : 'Market price bank'}</NavLink>
          <NavLink to="/studio"><LineIcon name="studio"/>{lang==='mn'?'3D кузовын студи':'3D vehicle studio'}</NavLink>
          {can.admin && <div className="nav-heading">{lang === 'mn' ? 'УДИРДЛАГА' : 'MANAGEMENT'}</div>}
          {can.admin && <NavLink to="/users"><LineIcon name="users"/>{t('nav_users')}</NavLink>}
          {can.admin && <NavLink to="/settings"><LineIcon name="settings"/>{t('nav_settings')}</NavLink>}
          <div className="nav-heading">{lang === 'mn' ? 'ХУВИЙН БҮРТГЭЛ' : 'PERSONAL'}</div>
          <NavLink to="/account"><LineIcon name="account"/>{t('nav_account')}</NavLink>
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
        <header className="workspace-topbar no-print"><div className="topbar-label"><span className="signal-dot"/> <span>{lang==='mn'?'ҮНЭЛГЭЭНИЙ АЖЛЫН ОРОН ЗАЙ':'APPRAISAL WORKSPACE'}</span></div><AppearanceControls/></header>
        <div className="route-surface" ref={surface}>
        <Suspense fallback={<div className="page">{t('loading')}</div>}>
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
          <Route path="/studio" element={<VehicleStudio />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        </Suspense>
        </div>
      </main>
    </div>
  )
}
