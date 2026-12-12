import {useState} from 'react'
import {Link} from 'react-router-dom'
import {useI18n} from '../lib/i18n'
import {useAuth} from '../lib/auth'
import StudioCanvas from './StudioCanvas'

export default function StudioHero(){
 const {t,lang}=useI18n(),{can}=useAuth(),mn=lang==='mn'
 const [material,setMaterial]=useState(0)
 return <section className="studio-hero no-print">
   <div className="hero-copy">
     <div className="studio-eyebrow"><span className="signal-dot"/> AUTO ESTIMATE / WORKSPACE</div>
     <h1>{t('nav_dashboard')}</h1>
     <p>{mn?'Үнэлгээ, зах зээлийн судалгаа, тайлан — нэг орон зайд.':'Appraisal, market evidence and reporting in one workspace.'}</p>
     <div className="hero-actions">{can.createCase&&<Link className="hero-primary" to="/cases/new">+ {t('nav_new_case')}</Link>}<Link className="hero-secondary" to="/studio">{mn?'3D студи':'3D studio'} <span aria-hidden="true">↗</span></Link></div>
   </div>
   <div className="hero-visual">
     <StudioCanvas material={material} label="Animated procedural material sculpture"/>
     <div className="material-strip" role="group" aria-label={mn?'3D материал':'3D material'}>
       {['Chrome','Glass','Titanium'].map((m,i)=><button type="button" key={m} aria-pressed={material===i} className={material===i?'selected':''} onClick={()=>setMaterial(i)}>{m}</button>)}
     </div>
     <span className="hero-index">01 / MATERIAL STUDY</span>
   </div>
 </section>
}
