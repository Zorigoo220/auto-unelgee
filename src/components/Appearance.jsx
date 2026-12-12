import {useAppearance} from '../lib/appearance'
import {useI18n} from '../lib/i18n'
export function Mark({small=false}){
  return <svg className={'ae-mark'+(small?' small-mark':'')} viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M4 29L15 8h8l13 21H4Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><path d="M11 24h18M20 9l-9 20m9-20 9 20" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M7 34h26" stroke="currentColor" strokeWidth="1.5" opacity=".45"/></svg>
}
const paths={
 dashboard:<><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/></>,
 cases:<><path d="M3 7h7l2 2h9v11H3z"/><path d="M3 7V4h7l2 3h9v2"/></>,
 plus:<><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M7 12h10"/></>,
 reports:<><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/></>,
 tools:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3M5 12h2m10 0h2"/></>,
 parts:<><path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/></>,
 market:<><path d="M3 20h18M5 16l5-6 4 3 6-8M16 5h4v4"/></>,
 studio:<><path d="M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/><path d="M7.5 4.5l9 5"/></>,
 users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0112 0v2M16 5a3 3 0 010 6m1 3a5 5 0 014 5"/></>,
 settings:<><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/></>,
 account:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0116 0v2"/></>,
 motion:<><path d="M2 12c3-9 7-9 10 0s7 9 10 0"/></>,
}
export function LineIcon({name}){return <svg className="line-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]||paths.dashboard}</svg>}
export function AppearanceControls(){
 const {style,setStyle,motion,reduced,toggleMotion}=useAppearance(),{lang}=useI18n(),mn=lang==='mn'
 return <div className="appearance-controls">
   <label className="appearance-select"><span className="sr-only">{mn?'Өнгөний горим':'Appearance'}</span><select value={style} onChange={e=>setStyle(e.target.value)}><option value="obsidian">Obsidian</option><option value="titanium">Titanium</option><option value="crystal">Crystal</option></select></label>
   <button type="button" className={'btn small motion-toggle '+(motion?'motion-on':'')} aria-pressed={motion} disabled={reduced} onClick={toggleMotion} title={reduced?(mn?'Төхөөрөмжийн хөдөлгөөн багасгах тохиргоо идэвхтэй':'System reduced motion enabled'):(mn?'3D хөдөлгөөнийг солих':'Toggle 3D motion')}><LineIcon name="motion"/><span>{motion?'Motion':'Static'}</span></button>
 </div>
}
