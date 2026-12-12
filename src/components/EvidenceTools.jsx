import { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useI18n, fmtMoney } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { normalizeVin,isStandardVin } from '../lib/workspace'
import { matchText,compKey,qualityFlags,aiSummary,clean } from '../lib/evidence'
import { decodeVin,readCatalog,findHistory,findLive,integration } from '../lib/evidenceApi'

function useTr(){const {lang,t}=useI18n();return {lang,t,tr:(mn,en)=>lang==='mn'?mn:en}}
export function VinLookup({vin,setVin,onApply,embedded=false}) {
  const {tr,t}=useTr()
  const [busy,setBusy]=useState(false),[result,setResult]=useState(null),[error,setError]=useState(''),[checked,setChecked]=useState(false)
  const generation=useRef(0)
  useEffect(()=>{generation.current++;setResult(null);setError('');setChecked(false);setBusy(false);return()=>{generation.current++}},[vin])
  async function lookup(){
    const current=++generation.current
    setBusy(true);setError('');setResult(null)
    try{const r=await decodeVin(vin);if(generation.current===current)setResult(r)}
    catch{if(generation.current===current)setError(tr('VIN мэдээлэл олдсонгүй эсвэл холбоос ажиллахгүй байна. NHTSA сайтаас шалгана уу.','VIN not found or service unavailable. Check NHTSA directly.'))}
    finally{if(generation.current===current)setBusy(false)}
  }
  return <div className="evidence-box">
    <h4>{tr('VIN таних — NHTSA vPIC','VIN decoder — NHTSA vPIC')}</h4>
    <div className="row gap wrap">{!embedded&&<input className="vin-input" aria-label="VIN" placeholder="17-character VIN" value={vin||''} onChange={e=>setVin(normalizeVin(e.target.value))} autoComplete="off"/>}<button className="btn small" disabled={!vin} onClick={()=>setChecked(true)}>{tr('Формат шалгах','Check format')}</button><button className="btn small primary" disabled={!isStandardVin(vin)||busy} onClick={lookup}>{busy?t('loading'):tr('VIN мэдээлэл татах','Decode VIN')}</button><a href="https://vpic.nhtsa.dot.gov/decoder/" target="_blank" rel="noreferrer">NHTSA ↗</a></div>
    <p className="muted small">{tr('Татах товч дарвал VIN-ийг АНУ-ын NHTSA-д илгээнэ. Монголын бүртгэл, эзэмшигч, ослын түүхийг батлахгүй. Япон chassis дугаар таарахгүй байж болно.','Decode sends the VIN to US NHTSA. It does not verify Mongolian registration, ownership or accident history. Japanese chassis IDs may not work.')}</p>
    {checked&&<p className={'alert '+(isStandardVin(vin)?'ok':'info')}>{isStandardVin(vin)?tr('17 тэмдэгттэй стандарт формат таарч байна.','Standard 17-character format matches.'):tr('Стандарт VIN 17 тэмдэгттэй, I, O, Q үсэггүй байна.','Standard VINs contain 17 characters and exclude I, O, Q.')}</p>}
    {error&&<p className="alert error" role="alert">{error}</p>}
    {result&&<><dl className="dl3">{[[t('make'),result.make],[t('model'),result.model],[tr('Загварын он','Model year'),result.model_year],[t('trim'),result.trim],[t('engine_cc'),result.engine_cc],[tr('Кузов','Body'),result.body],[tr('Үйлдвэрийн улс','Plant country'),result.plant_country],[t('fuel_type'),result.fuel]].filter(([,v])=>v).map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v}</dd></div>)}</dl>
      {result.errorCode&&result.errorCode!=='0'&&<p className="alert info">{tr('Хэсэгчилсэн үр дүн — эх мэдээллийг шалгана уу.','Partial result — verify against the original vehicle.') } {result.errorText}</p>}
      <p className="muted small">{tr('Загварын он үйлдвэрлэсэн онтой адил байх албагүй.','Model year is not necessarily the manufacture year.')}</p>
      {onApply&&<button className="btn small" onClick={()=>onApply(result)}>{tr('Мэдээллийг маягтад ашиглах','Use in form')}</button>}</>}
  </div>
}
export function MarketEvidence({vehicle,reportId,asOf,existing,onAdd}){
  const {tr,t}=useTr()
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[mode,setMode]=useState('')
  const id=useRef(0)
  useEffect(()=>{id.current++;setRows(null);setBusy('');setError('');setMode('');return()=>{id.current++}},[vehicle.make,vehicle.model,vehicle.manufacture_year,reportId,asOf])
  const eligible=!!clean(vehicle.make)&&!!clean(vehicle.model)
  const currentDate=new Date().toISOString().slice(0,10)
  const liveAllowed=!asOf||asOf===currentDate
  async function search(kind){
    const seq=++id.current
    setBusy(kind);setRows(null);setError('');setMode(kind)
    try{
      const found=await(kind==='history'?findHistory(vehicle,reportId,asOf):findLive(vehicle))
      if(id.current===seq)setRows(found)
    }catch(e){if(id.current===seq)setError(kind==='history'?tr('Өмнөх тайлангийн жишиг ачаалж чадсангүй.','Could not load historical evidence.'):tr('Гаднын үнийн API идэвхгүй эсвэл алдаатай. Админ тохиргоог шалгана уу.','External price API is not configured or unavailable. Check administrator setup.'))}
    finally{if(id.current===seq)setBusy('')}
  }
  const used=new Set((existing||[]).map(compKey))
  return <div className="evidence-box">
    <h4>{tr('Зах зээлийн жишиг автоматаар хайх','Find market evidence')}</h4>
    <div className="row gap wrap"><button className="btn small" disabled={!eligible||!!busy} onClick={()=>search('history')}>{tr('Өмнөх баталгаажсан тайлангаас','From finalized reports')}</button><button className="btn small" disabled={!eligible||!!busy||!liveAllowed} onClick={()=>search('live')}>{tr('Шинэ зарын API-аас','From live listing API')}</button><a href="https://www.unegui.mn/avto-mashin/" target="_blank" rel="noreferrer">Unegui.mn ↗</a></div>
    {!eligible&&<p className="muted small">{tr('Марк, моделийг эхлээд бөглөнө үү.','Enter make and model first.')}</p>}
    {!liveAllowed&&<p className="muted small">{tr('Өнгөрсөн огнооны тайланд өнөөдрийн зарын үнэ ашиглахгүй.','Live listings are disabled for backdated reports.')}</p>}
    <p className="muted small">{tr('Архиваас ижил марк, модельтой хэрэгт ашигласан сүүлийн 180 хоногийн жишиг хайна. Эдгээр нь өнөөдрийн үнэ биш; тухайн жишгийн нийцэл, эх сурвалж, огноог баталгаажуулна уу.','Searches comparables used in same-make/model finalized cases over 180 days. Historical evidence is not today’s price; verify each comparable, source and date.')}</p>
    {busy&&<p role="status">{t('loading')}</p>}
    {error&&<p className="alert info" role="alert">{error}</p>}
    {rows&&<>{mode==='live'&&<p className="muted small">{tr('Монгол, MNT, 30 хоногийн доторх зарын санал үнэ. Борлуулсан үнэ биш.','Mongolia, MNT, listing asking prices observed within 30 days. Not sale prices.')}</p>}{!rows.length?<p>{tr('Тохирох жишиг олдсонгүй.','No matching evidence found.')}</p>:<div className="table-wrap"><table><thead><tr>{[t('comp_desc'),t('comp_year'),t('comp_mileage'),t('comp_price'),t('comp_source')].map((x,i)=><th key={i}>{x}</th>)}<th/></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.description}</td><td>{r.year||'—'}</td><td>{r.mileage===''?'—':r.mileage}</td><td className="num">{fmtMoney(r.price)}</td><td className="source-cell">{r.source}</td><td><button className="btn small" disabled={used.has(compKey(r))} onClick={()=>onAdd({description:r.description,year:r.year,mileage:r.mileage,price:r.price,source:r.source})}>{used.has(compKey(r))?'✓':'+ '+t('add')}</button></td></tr>)}</tbody></table></div>}</>}
  </div>
}
export function PartPicker({vehicle,onAdd}){
  const {tr,t}=useTr()
  const [items,setItems]=useState(null),[q,setQ]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  async function load(){setBusy(true);setError('');try{setItems((await readCatalog()).items)}catch{setError(tr('Сэлбэгийн сан ачаалсангүй.','Could not load catalog.'))}finally{setBusy(false)}}
  const filtered=(items||[]).filter(r=>(!r.make||!vehicle.make||matchText(r.make)===matchText(vehicle.make))&&(!r.model||!vehicle.model||matchText(r.model)===matchText(vehicle.model))&&matchText([r.name,r.sku,r.make,r.model].join(' ')).includes(matchText(q))).slice(0,50)
  return <div className="evidence-box"><div className="row gap wrap"><h4>{tr('Сэлбэгийн нэгдсэн сан','Shared parts catalog')}</h4><button className="btn small" onClick={load} disabled={busy}>{busy?t('loading'):tr('Сангаас сонгох','Load catalog')}</button><Link to="/parts">{tr('Сан харах','View catalog')}</Link></div>
    {error&&<p className="alert error">{error}</p>}
    {items&&<><input value={q} onChange={e=>setQ(e.target.value)} placeholder={tr('Нэр / код хайх','Search name / code')} aria-label={t('search')}/>{!filtered.length?<p className="muted">{tr('Тохирох бүртгэл алга. Админ санд эх сурвалжтай бодит үнэ оруулна.','No matching entries. Admin can add verified prices to the catalog.')}</p>:<div className="table-wrap"><table><thead><tr><th>{t('r_name')}</th><th>{t('r_unit')}</th><th>{t('r_hours')}</th><th>{t('comp_source')}</th><th/></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td>{r.name} {r.sku&&' · '+r.sku}<div className="muted small">{r.make} {r.model}</div></td><td className="num">{fmtMoney(r.unit_price)}</td><td>{r.labor_hours}</td><td className="source-cell">{r.source} · {r.observed_at}</td><td><button className="btn small" onClick={()=>onAdd({category:r.category,name:r.name+(r.sku?' ['+r.sku+']':''),qty:1,unit_price:r.unit_price,labor_hours:r.labor_hours})}>+ {t('add')}</button></td></tr>)}</tbody></table></div>}<p className="muted small">{tr('Үнэ болон тохирох эсэхийг шалгаж байж ашиглана.','Check price freshness and compatibility before use.')}</p></>}
  </div>
}
const FLAGS={
  year:['Үйлдвэрлэсэн он дутуу.','Manufacture year is missing.'],mileage:['Гүйлт дутуу.','Mileage is missing.'],basis:['Тооцооны суурь үнэ байхгүй.','No price basis.'],sample:['3-аас цөөн жишигтэй; зах зээлийн нотолгоо хязгаарлагдмал.','Fewer than three comparables; limited market evidence.'],sources:['Эх сурвалжгүй жишиг байна.','Some comparables lack sources.'],duplicates:['Давхардсан жишиг байж болзошгүй.','Possible duplicate comparables.'],comparisonFields:['Жишгийн он/гүйлт дутуу.','Comparable year or mileage is missing.'],dispersion:['Тохируулсан үнийн хэлбэлзэл өндөр (CV > 25%).','High adjusted-price dispersion (CV > 25%).'],weights:['Үнэлгээний аргын жин буруу.','Invalid method weights.']}
export function EstimateAssistant({vehicle,report,comps,valuation,onApply}){
  const {tr,lang,t}=useTr(),{can}=useAuth()
  const [busy,setBusy]=useState(false),[answer,setAnswer]=useState(null),[error,setError]=useState('')
  const summary=aiSummary(vehicle,report,valuation,comps), key=JSON.stringify(summary)
  const request=useRef(0)
  useEffect(()=>{request.current++;setBusy(false);setAnswer(null);setError('');return()=>{request.current++}},[key,lang])
  const flags=qualityFlags(vehicle,report,comps,valuation)
  async function analyze(){
    const n=++request.current;setBusy(true);setError('');setAnswer(null)
    try{const res=await integration('ai',{lang,summary});if(request.current===n)setAnswer(res.text)}
    catch{if(request.current===n)setError(tr('AI сервер идэвхгүй эсвэл API түлхүүр тохируулаагүй. Доорх автомат чанарын шалгалт хэвээр ажиллана.','AI service unavailable or unconfigured. The automatic quality checks still work.'))}
    finally{if(request.current===n)setBusy(false)}
  }
  return <div className="evidence-box"><h4>{tr('Үнэлгээний чанарын туслах','Appraisal quality assistant')}</h4><p className="muted small">{tr('Автомат дүрмийн шалгалт; статистикийн баталгаатай итгэлцлийн оноо биш.','Automatic rule-based checks; not a calibrated confidence score.')}</p>
    {flags.length?<ul className="quality-list">{flags.map(f=><li key={f}>{FLAGS[f][lang==='mn'?0:1]}</li>)}</ul>:<p className="alert ok">{tr('Эдгээр үндсэн шалгалтаар анхааруулга илрээгүй. Мэргэжлийн хяналт шаардлагатай.','No warnings from these basic checks. Professional review is still required.')}</p>}
    {can.admin&&<><button className="btn small" disabled={busy||!valuation||valuation.finalValue==null||valuation.invalidWeights} onClick={analyze}>{busy?t('loading'):tr('AI дүгнэлт боловсруулах','Generate AI review')}</button><p className="muted small">{tr('Зөвхөн тоон хураангуйг OpenAI-д илгээнэ; нэр, VIN, улсын дугаар явуулахгүй. API төлбөр гарч болно.','Only numerical summaries go to OpenAI; no name, VIN or plate number. API charges may apply.')}</p></>}
    {error&&<div className="alert info" role="alert">{error}</div>}
    {answer&&<><div className="alert info" style={{whiteSpace:'pre-wrap'}}>{answer}</div>{onApply&&<button className="btn small" onClick={()=>onApply(answer)}>{tr('Дүгнэлтэд ноорог болгон нэмэх','Append as draft conclusion')}</button>}</>}
  </div>
}
