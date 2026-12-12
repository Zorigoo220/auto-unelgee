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
import { WorkspaceNav,WorkspaceTopbar,MobileDock,useNavigation } from './components/WorkspaceNav'
import VehicleStudio from './pages/VehicleStudio'
import RecoveryBoundary from './components/RecoveryBoundary'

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
  const nav=useNavigation()
  const location = useLocation()
  const {motion}=useAppearance()
  const surface=useRef(null)
  useEffect(()=>{if(motion&&surface.current?.animate){const a=surface.current.animate([{opacity:.88,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:185,easing:'cubic-bezier(.2,.75,.25,1)'});return()=>a.cancel()}},[location.pathname,motion])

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
    <div className={'shell workspace-shell'+(nav.collapsed?' rail-collapsed':'')+(nav.open?' drawer-active':'')+(/^\/(cases|reports)\/[^/]+/.test(location.pathname)?'':' has-mobile-dock')}>
      <WorkspaceNav nav={nav} langToggle={<LangToggle/>}/>
      <main className="content">
        <WorkspaceTopbar nav={nav}/>
        <div className="route-surface" ref={surface}>
        <RecoveryBoundary key={location.pathname}>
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
        </RecoveryBoundary>
        </div>
      </main>
      <MobileDock nav={nav}/>
    </div>
  )
}
