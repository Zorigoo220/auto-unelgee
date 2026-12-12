import {useEffect,useRef,useState} from 'react'
import {NavLink,useLocation} from 'react-router-dom'
import {Mark,LineIcon,AppearanceControls} from './Appearance'
import {useI18n} from '../lib/i18n'
import {useAuth} from '../lib/auth'

const entries=[
 {group:'work',items:[['/','dashboard','nav_dashboard'],['/cases','cases','nav_cases'],['/cases/new','plus','nav_new_case','createCase'],['/reports','reports','nav_reports']]},
 {group:'research',items:[['/tools','tools',['Шуурхай үнэлгээ / VIN','Quick estimate / VIN']],['/parts','parts',['Сэлбэгийн сан','Parts catalog']],['/market','market',['Зах зээлийн үнэ','Market price bank']],['/studio','studio',['3D кузовын студи','3D vehicle studio']]]},
 {group:'admin',items:[['/users','users','nav_users','admin'],['/settings','settings','nav_settings','admin']]},
 {group:'personal',items:[['/account','account','nav_account']]}
]
const groupNames={work:['Үндсэн ажил','Workspace'],research:['Судалгаа, багаж','Evidence & tools'],admin:['Удирдлага','Management'],personal:['Хувийн бүртгэл','Account']}
const routeMatch=(path,url)=>url==='/'?path==='/':url==='/cases'?path.startsWith('/cases')&&path!=='/cases/new':path===url||path.startsWith(url+'/')
const label=(t,lang,v)=>Array.isArray(v)?v[lang==='mn'?0:1]:t(v)
const readCollapsed=()=>{try{return localStorage.getItem('ae-nav-rail')==='1'}catch{return false}}
export function useNavigation(){
 const [collapsed,setCollapsed]=useState(readCollapsed),[open,setOpen]=useState(false)
 const location=useLocation()
 useEffect(()=>{setOpen(false)},[location.pathname])
 useEffect(()=>{try{localStorage.setItem('ae-nav-rail',collapsed?'1':'0')}catch{}},[collapsed])
 useEffect(()=>{
  if(!open)return
  const prev=document.body.style.overflow;document.body.style.overflow='hidden'
  function key(e){if(e.key==='Escape')setOpen(false)}
  document.addEventListener('keydown',key)
  const media=matchMedia('(min-width:901px)'),resize=e=>{if(e.matches)setOpen(false)}
  media.addEventListener('change',resize)
  return()=>{document.body.style.overflow=prev;document.removeEventListener('keydown',key);media.removeEventListener('change',resize)}
 },[open])
 return {collapsed,open,setOpen,toggleRail:()=>setCollapsed(v=>!v)}
}
const MenuIcon=({close=false})=><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">{close?<path d="m6 6 12 12M18 6 6 18"/>:<><path d="M4 7h16M4 12h12M4 17h16"/></>}</svg>
const RailIcon=()=> <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16m8-11-3 3 3 3"/></svg>
export function WorkspaceNav({nav,langToggle}){
 const {t,lang}=useI18n(),mn=lang==='mn', {can,profile,session,role,signOut}=useAuth(),loc=useLocation()
 const [query,setQuery]=useState(''),[closed,setClosed]=useState({})
 const area=useRef(null),indicator=useRef(null),list=useRef(null),first=useRef(null)
 const sections=entries.map(g=>({...g,items:g.items.filter(([, ,v,perm])=>(!perm||can[perm])&&(!query.trim()||label(t,lang,v).toLowerCase().includes(query.trim().toLowerCase())))})).filter(g=>g.items.length)
 const name=profile.full_name||session.user.email||profile.email||''
 const active=sections.flatMap(g=>g.items).find(([url])=>routeMatch(loc.pathname,url))
 useEffect(()=>{if(nav.open){first.current?.focus();setQuery('')}},[nav.open])
 useEffect(()=>{if(active){const group=entries.find(g=>g.items.some(([url])=>url===active[0]));if(group)setClosed(v=>v[group.group]?{...v,[group.group]:false}:v)}},[loc.pathname])
 useEffect(()=>{
  const el=list.current;if(!el)return
  const update=()=>{
   const selected=el.querySelector('.nav-current')
   if(!selected||!indicator.current||!selected.offsetHeight){indicator.current?.style.setProperty('opacity','0');return}
   const rect=selected.getBoundingClientRect(),parent=el.getBoundingClientRect()
   indicator.current.style.setProperty('--nav-y',rect.top-parent.top+el.scrollTop+'px')
   indicator.current.style.setProperty('--nav-h',rect.height+'px')
   indicator.current.style.setProperty('opacity','1')
  }
  update()
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(update):null;ro?.observe(el)
  if(area.current)ro?.observe(area.current)
  window.addEventListener('resize',update)
  return()=>{ro?.disconnect();window.removeEventListener('resize',update)}
 },[loc.pathname,nav.collapsed,nav.open,query,closed,lang])
 function key(e){
  if(e.key!=='Tab'||!nav.open||!area.current)return
  const nodes=[...area.current.querySelectorAll('button:not(:disabled),input,select,a[href]')].filter(n=>n.getClientRects().length)
  if(!nodes.length)return
  if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus()}
  else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus()}
 }
 return <>
  <button type="button" aria-label={mn?'Цэс хаах':'Close navigation'} className={'nav-scrim '+(nav.open?'shown':'')} tabIndex={-1} onClick={()=>nav.setOpen(false)}/>
  <aside ref={area} id="workspace-nav" className={'sidebar workspace-nav no-print '+(nav.open?'drawer-open':'')+(nav.collapsed?' nav-rail':'')} onKeyDown={key} aria-label={mn?'Үндсэн цэс':'Main navigation'}>
   <div className="nav-brand-row"><NavLink className="nav-brand" to="/" onClick={()=>nav.setOpen(false)} aria-label="Auto Estimate"><Mark/><div className="nav-brand-text"><strong>{t('app_name')}</strong><span>AUTO ESTIMATE</span></div></NavLink><button ref={first} className="nav-icon drawer-close" aria-label={mn?'Цэс хаах':'Close menu'} onClick={()=>nav.setOpen(false)}><MenuIcon close/></button><button className="nav-icon rail-toggle" aria-label={mn?'Цэс эвхэх / дэлгэх':'Collapse / expand sidebar'} aria-pressed={nav.collapsed} onClick={nav.toggleRail}><RailIcon/></button></div>
   <div className="nav-search"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.7" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4 4"/></svg><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={mn?'Цэс хайх':'Find menu'} aria-label={mn?'Цэс хайх':'Find menu'}/>{query&&<button className="nav-icon" onClick={()=>setQuery('')} aria-label={mn?'Хайлт цэвэрлэх':'Clear search'}>×</button>}</div>
   <nav ref={list} className="nav-scroll" id="app-nav"><div ref={indicator} className="nav-highlight" aria-hidden="true"/>
    {sections.map(g=><section className="nav-section" key={g.group}>
      <button type="button" className="nav-group-label" aria-expanded={!closed[g.group]||!!query||nav.collapsed} onClick={()=>setClosed(v=>({...v,[g.group]:!v[g.group]}))}><span>{groupNames[g.group][mn?0:1]}</span><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m3 4 3 3 3-3"/></svg></button>
      <div className={'nav-section-list '+(closed[g.group]&&!query&&!nav.collapsed?'closed':'')}>
        {g.items.map(([url,icon,value])=>{const text=label(t,lang,value),current=routeMatch(loc.pathname,url);return <NavLink key={url} to={url} end={url==='/'||url==='/cases'} className={()=>'nav-link'+(current?' nav-current':'')} aria-current={current?'page':undefined} title={text} onClick={()=>{setQuery('');nav.setOpen(false)}}><LineIcon name={icon}/><span className="nav-link-text">{text}</span>{current&&<span className="nav-active-dot"/>}</NavLink>})}
      </div>
    </section>)}
    {!sections.length&&<p className="nav-no-results">{mn?'Цэс олдсонгүй.':'No matching menu.'}</p>}
   </nav>
   <footer className="nav-footer">
    <div className="nav-user"><span className="nav-avatar">{name.slice(0,1).toUpperCase()||'A'}</span><div className="nav-user-copy"><strong title={name}>{name}</strong><span>{t('role_'+role)} · Studio 3.3</span></div></div>
    <div className="nav-footer-actions">{langToggle}<button className="btn small nav-logout" onClick={signOut} title={t('logout')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 4H5v16h7m-2-8h11m-4-4 4 4-4 4"/></svg><span>{t('logout')}</span></button></div>
   </footer>
  </aside>
 </>
}
export function WorkspaceTopbar({nav}){
 const {lang,t}=useI18n(),{can}=useAuth(),loc=useLocation(),mn=lang==='mn'
 const current=entries.flatMap(g=>g.items).find(([url,, ,perm])=>(!perm||can[perm])&&routeMatch(loc.pathname,url))
 return <header className="workspace-topbar workspace-topbar-v2 no-print">
   <div className="topbar-start"><button className="nav-icon mobile-nav-trigger" aria-controls="workspace-nav" aria-expanded={nav.open} onClick={()=>nav.setOpen(v=>!v)} aria-label={mn?'Цэс нээх':'Open menu'}><MenuIcon/></button><div className="topbar-crumb"><span>{mn?'Ажлын орон зай':'Workspace'}</span><span aria-hidden="true">/</span><strong>{current?label(t,lang,current[2]):t('app_name')}</strong></div></div>
   <div className="row gap topbar-end"><span className="build-label" title={import.meta.env.VITE_BUILD_SHA||'Local build'}>3.3</span><AppearanceControls/></div>
 </header>
}

export function MobileDock({nav}){
 const {t,lang}=useI18n(),{can}=useAuth(),loc=useLocation(),mn=lang==='mn'
 // Keep the bottom bar out of data-entry screens and printable report views.
 if(/^\/cases\/[^/]+(?:\/edit)?$/.test(loc.pathname)||/^\/reports\/[^/]+(?:\/edit)?$/.test(loc.pathname))return null
 const items=[['/','dashboard',mn?'Самбар':'Home'],['/cases','cases',mn?'Хэргүүд':'Cases'],...(can.createCase?[['/cases/new','plus',mn?'Шинэ':'New']]:[['/tools','tools',mn?'Тооцоо':'Tools']]),['/reports','reports',mn?'Тайлан':'Reports']]
 return <nav className="mobile-dock no-print" aria-label={mn?'Шуурхай цэс':'Quick navigation'}>
 {items.map(([url,icon,text])=><NavLink key={url} to={url} end={url==='/'||url==='/cases'} className={()=>'dock-link'+(routeMatch(loc.pathname,url)?' dock-active':'')}><LineIcon name={icon}/><span>{text}</span></NavLink>)}
 <button type="button" className={'dock-link'+(nav.open?' dock-active':'')} aria-expanded={nav.open} aria-controls="workspace-nav" onClick={()=>nav.setOpen(v=>!v)}><MenuIcon/><span>{mn?'Цэс':'More'}</span></button>
 </nav>
}
