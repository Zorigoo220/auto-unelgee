import {useState,lazy,Suspense} from 'react'
import {Link} from 'react-router-dom'
import {useI18n} from '../lib/i18n'
import {useAuth} from '../lib/auth'
import {useAppearance} from '../lib/appearance'
import {LineIcon} from './Appearance'
const VehicleCanvas=lazy(()=>import('./VehicleCanvas'))
const INITIAL={yaw:.86,pitch:.21,zoom:1.08}
export default function StudioHero(){
 const {t,lang}=useI18n(),{can}=useAuth(),{motion}=useAppearance(),mn=lang==='mn'
 const [orbit,setOrbit]=useState(INITIAL),[spin,setSpin]=useState(true),[material,setMaterial]=useState(0)
 return <section className="drive-hero no-print">
   <div className="drive-visual">
     <div className="drive-overline"><span>DESIGN STUDIO</span><span>03.2 / LIVE 3D</span></div>
     <Suspense fallback={<div className="drive-loading">{mn?'3D загвар ачаалж байна…':'Loading 3D model…'}</div>}>
       <VehicleCanvas orbit={orbit} material={material} spin={motion&&spin} onInteract={()=>setSpin(false)} onOrbit={setOrbit} panel={0} lights label={mn?'Эргүүлж үзэх 3D автомашины лавлах загвар':'Interactive 3D vehicle reference'}/>
     </Suspense>
     <div className="drive-bottom">
       <span className="drive-caption">{mn?'Ерөнхий кузовын лавлах':'Generic body reference'}</span>
       <div className="drive-controls">
         {[0,1,3].map((i)=><button key={i} className={'paint-swatch paint-'+i+(material===i?' selected':'')} aria-label={['Liquid silver','Graphite','','Deep ocean'][i]} aria-pressed={material===i} onClick={()=>setMaterial(i)}><span/></button>)}
         <button className="drive-motion" type="button" disabled={!motion} aria-pressed={motion&&spin} aria-label={spin?(mn?'Эргэлт зогсоох':'Pause rotation'):(mn?'Эргэлт эхлүүлэх':'Start rotation')} onClick={()=>setSpin(v=>!v)}>
         <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">{motion&&spin?<><rect x="5" y="4" width="3" height="12" rx="1"/><rect x="12" y="4" width="3" height="12" rx="1"/></>:<path d="M6 4l10 6-10 6z"/>}</svg></button>
       </div>
     </div>
   </div>
   <div className="drive-copy">
     <div className="drive-kicker"><span className="signal-dot"/> AUTO ESTIMATE</div>
     <h1>{mn?'Үнэлгээний ажлын орон зай':'Your appraisal workspace'}</h1>
     <p>{mn?'Хэрэг, зах зээлийн судалгаа, үнэлгээ, тайлангаа нэг дор удирдана.':'Manage cases, market evidence, appraisals and reports in one place.'}</p>
     <div className="drive-actions">
       {can.createCase&&<Link className="drive-main" to="/cases/new"><LineIcon name="plus"/>{t('nav_new_case')}</Link>}
       <Link className="drive-alt" to="/studio"><LineIcon name="studio"/>{mn?'3D кузов':'3D studio'}<span aria-hidden="true">↗</span></Link>
     </div>
   </div>
 </section>
}
export function QuickLinks(){
 const {t,lang}=useI18n(),mn=lang==='mn'
 const items=[['/cases','cases',mn?'Хэргүүд':'Cases'],['/reports','reports',mn?'Тайлан':'Reports'],['/tools','tools',mn?'Тооцоолуур':'Estimate'],['/parts','parts',mn?'Сэлбэг':'Parts'],['/market','market',mn?'Зах зээл':'Market']]
 return <nav className="quick-links no-print" aria-label={mn?'Шуурхай хандалт':'Quick access'}>{items.map(([to,icon,label])=><Link key={to} to={to}><LineIcon name={icon}/><span>{label}</span><span className="quick-arrow" aria-hidden="true">↗</span></Link>)}</nav>
}
