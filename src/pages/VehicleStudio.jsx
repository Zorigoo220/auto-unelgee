import {useState} from 'react'
import {useI18n} from '../lib/i18n'
import {useAppearance} from '../lib/appearance'
import {PANELS,DEFAULT_ORBIT,orbitBy,zoomBy,panelById} from '../lib/studio'
import VehicleCanvas from '../components/VehicleCanvas'
import RecoveryBoundary from '../components/RecoveryBoundary'
import {FINISHES,VIEWS} from '../lib/vehicleMesh'

export function VehicleInspector({onAdd,embedded=false}){
 const {lang,t}=useI18n(),mn=lang==='mn', {motion}=useAppearance()
 const [orbit,setOrbit]=useState(DEFAULT_ORBIT),[panel,setPanel]=useState(0),[material,setMaterial]=useState(0),[spin,setSpin]=useState(false)
 const [lights,setLights]=useState(true),[studio,setStudio]=useState(false)
 const selected=panelById(panel)
 const pick=id=>{setPanel(id);setSpin(false)}
 return <div className={'vehicle-inspector '+(embedded?'inspector-embedded':'')}>
   <div className="studio-stage">
     <div className="stage-top"><div className="studio-eyebrow">EV FASTBACK / DESIGN STUDIO</div><div className="stage-badge">{mn?'Лавлах загвар':'Reference model'}</div></div>
     <RecoveryBoundary vehicle><VehicleCanvas material={material} panel={panel} orbit={orbit} onOrbit={setOrbit} onPanel={pick} onInteract={()=>setSpin(false)} spin={motion&&spin} lights={lights} studio={studio} label={mn?'Эргүүлж болох орчин үеийн 3D кузов':'Rotatable modern generic EV fastback'}/></RecoveryBoundary>
     <div className="stage-bottom"><span>{mn?'Чирж эргүүлэх · хэсэг дээр дарах':'Drag to orbit · tap to select'}</span><span>REALTIME / WEBGL</span></div>
   </div>
   <div className="vehicle-viewbar no-print">
     <div className="vehicle-presets" role="group" aria-label={mn?'Харах өнцөг':'Camera presets'}>
       {[[mn?'Урд':'Front','front'],['3/4','threeQuarter'],[mn?'Хажуу':'Side','side'],[mn?'Ард':'Rear','rear'],[mn?'Дээрээс':'Top','top']].map(([name,key])=><button type="button" key={key} className="view-chip" onClick={()=>{setSpin(false);setOrbit({...VIEWS[key]})}}>{name}</button>)}
     </div>
     <div className="row gap wrap"><button type="button" className="btn small" aria-pressed={lights} onClick={()=>setLights(v=>!v)}>{mn?'LED гэрэл':'LED lights'}</button><button type="button" className="btn small" aria-pressed={studio} onClick={()=>setStudio(v=>!v)}>{studio?(mn?'Харанхуй студи':'Dark studio'):(mn?'Гэрэлтэй студи':'Light studio')}</button></div>
   </div>
   <div className="studio-orbit-controls no-print">
     <div className="row gap wrap">
       <button className="btn small" onClick={()=>{setSpin(false);setOrbit(o=>orbitBy(o,-40,0))}} aria-label={mn?'Зүүн тийш эргүүлэх':'Rotate left'}>←</button>
       <button className="btn small" onClick={()=>{setSpin(false);setOrbit(o=>orbitBy(o,40,0))}} aria-label={mn?'Баруун тийш эргүүлэх':'Rotate right'}>→</button>
       <button className="btn small" onClick={()=>{setSpin(false);setOrbit(o=>orbitBy(o,0,32))}} aria-label={mn?'Дээрээс харах':'Tilt up'}>↑</button>
       <button className="btn small" onClick={()=>{setSpin(false);setOrbit(o=>orbitBy(o,0,-32))}} aria-label={mn?'Доороос харах':'Tilt down'}>↓</button>
       <button className="btn small" onClick={()=>setOrbit(o=>zoomBy(o,-.15))} aria-label={mn?'Холдуулах':'Zoom out'}>−</button>
       <button className="btn small" onClick={()=>setOrbit(o=>zoomBy(o,.15))} aria-label={mn?'Ойртуулах':'Zoom in'}>+</button>
       <button className="btn small" onClick={()=>{setOrbit(DEFAULT_ORBIT);setPanel(0);setSpin(false)}}>{mn?'Анхны байрлал':'Reset view'}</button>
       <button className="btn small" disabled={!motion} aria-pressed={spin&&motion} onClick={()=>setSpin(v=>!v)}>{spin&&motion?(mn?'Зогсоох':'Pause'):(mn?'Автомат эргэлт':'Auto orbit')}</button>
     </div>
     <div className="row gap wrap material-choice" role="group" aria-label={mn?'Кузовын өнгө':'Body finish'}>
       {FINISHES.map((m,i)=><button type="button" key={m} className={'paint-swatch paint-'+i+(material===i?' selected':'')} aria-label={m} title={m} aria-pressed={material===i} onClick={()=>setMaterial(i)}><span/></button>)}<span className="muted small">{FINISHES[material]}</span>
     </div>
   </div>
   <div className="studio-panel-select">
     <div className="row between"><h3>{mn?'Кузовын хэсэг':'Body panel'}</h3>{selected&&<span className="badge">{mn?selected.mn:selected.en}</span>}</div>
     <div className="panel-grid" role="group" aria-label={mn?'Хэсэг сонгох':'Select panel'}>
       {PANELS.map(p=><button key={p.id} type="button" className={'panel-button '+(panel===p.id?'selected':'')} aria-pressed={panel===p.id} onClick={()=>pick(p.id)}><span className="panel-number">{String(p.id).padStart(2,'0')}</span>{mn?p.mn:p.en}</button>)}
     </div>
     {onAdd&&<div className="row gap wrap" style={{marginTop:12}}><button className="btn primary" disabled={!selected} onClick={()=>onAdd(mn?selected.mn:selected.en)}>{mn?'Сонгосон хэсгийг засварт нэмэх':'Add selected panel to estimate'}</button><span className="muted small">{mn?'Бодит гэмтэл, үнэ, цагийг өөрөө шалгаж бөглөнө.':'Verify the actual damage and enter price and labor yourself.'}</span></div>}
     <p className="muted small">{mn?'Орчин үеийн fastback кузовын ерөнхий 3D лавлах загвар. VIN-д таарсан үйлдвэрийн модель биш; сонголт нь гэмтлийг автоматаар баталгаажуулахгүй.':'Generic procedural 3D reference, not a VIN-matched manufacturer model. Selection does not verify damage.'}</p>
   </div>
 </div>
}
export default function VehicleStudio(){
 const {lang}=useI18n(),mn=lang==='mn'
 return <div className="page"><div className="page-kicker">AUTO ESTIMATE / STUDIO</div><h2>{mn?'3D кузовын студи':'3D vehicle studio'}</h2><p className="muted">{mn?'Кузовын хэсгийг орон зайд эргүүлж, сонгон харах интерактив лавлах.':'Inspect and select body panels in an interactive 3D reference.'}</p><section className="card studio-card"><VehicleInspector/></section></div>
}
