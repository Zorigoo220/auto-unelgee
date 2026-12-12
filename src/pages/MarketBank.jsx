import {useEffect,useState} from 'react'
import {useAuth} from '../lib/auth'
import {useI18n,fmtMoney} from '../lib/i18n'
import {supabase} from '../lib/supabase'
import {Field,Section} from '../components/ui'
import {readMarketBank} from '../lib/evidenceApi'
import {quoteItem,quoteKey,parseCsv,MARKET_HEADERS} from '../lib/freeEvidence'
import {matchText} from '../lib/evidence'
import {downloadCsv} from '../lib/workspace'

const today=()=>new Date().toISOString().slice(0,10)
const fresh=()=>({id:'',make:'',model:'',description:'',year:'',mileage:'',price:'',source:'',observed_at:today()})
export default function MarketBank(){
  const {can}=useAuth(),{t,lang}=useI18n(),tr=(mn,en)=>lang==='mn'?mn:en
  const [items,setItems]=useState(null),[version,setVersion]=useState(null),[form,setForm]=useState(fresh),[q,setQ]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState(null),[preview,setPreview]=useState(null)
  async function load(){
    setBusy(true);setMsg(null);setPreview(null)
    try{const r=await readMarketBank();setItems(r.items);setVersion(r.version)}
    catch(e){setMsg({type:'error',text:e.message||tr('Сан ачаалагдсангүй.','Could not load bank.')})}
    finally{setBusy(false)}
  }
  useEffect(()=>{load()},[])
  async function persist(next){
    if(!can.admin||busy||items===null)return false
    if(next.length>2000){setMsg({type:'error',text:tr('Сангийн дээд хэмжээ 2000 мөр.','Bank limit: 2000 records.')});return false}
    setBusy(true);setMsg(null)
    try{
      const payload={key:'market_bank',value:{items:next},updated_at:new Date().toISOString()}
      const res=version?await supabase.from('settings').update(payload).eq('key','market_bank').eq('updated_at',version).select('updated_at').maybeSingle():await supabase.from('settings').insert(payload).select('updated_at').single()
      if(res.error||!res.data)throw Error(res.error?.message||tr('Сан өөрчлөгдсөн тул дахин ачаална уу.','Bank changed; reload first.'))
      setItems(next);setVersion(res.data.updated_at);setPreview(null);setMsg({type:'ok',text:t('saved')});return true
    }catch(e){setMsg({type:'error',text:e.message});return false}
    finally{setBusy(false)}
  }
  async function save(){
    const entry=quoteItem({...form,id:form.id||crypto.randomUUID()})
    if(!entry){setMsg({type:'error',text:tr('Марк, модель, он, эерэг үнэ, эх сурвалж, бодит огноо шаардлагатай. Гүйлт хоосон эсвэл эерэг бүхэл тоо байна.','Make, model, valid year, positive price, source and date required. Mileage may be blank or a nonnegative integer.')});return}
    if(items.some(x=>x.id!==entry.id&&quoteKey(x)===quoteKey(entry))){setMsg({type:'error',text:tr('Ижил бүртгэл байна.','Duplicate record.')});return}
    const next=items.some(x=>x.id===entry.id)?items.map(x=>x.id===entry.id?entry:x):[...items,entry]
    if(await persist(next))setForm(fresh())
  }
  async function importFile(e){
    const file=e.target.files?.[0];e.target.value=''
    if(!file||busy||items===null)return
    setBusy(true);setPreview(null);setMsg(null)
    try{
      if(file.size>500000)throw Error('SIZE')
      const rows=parseCsv(await file.text())
      if(!rows.length||!MARKET_HEADERS.every(h=>Object.hasOwn(rows[0],h)))throw Error('CSV_HEADERS')
      const seen=new Set(items.map(quoteKey)),valid=[];let invalid=0,duplicates=0
      for(const row of rows){
        const item=quoteItem({...row,id:crypto.randomUUID()})
        if(!item){invalid++;continue}
        const key=quoteKey(item)
        if(seen.has(key)){duplicates++;continue}
        seen.add(key);valid.push(item)
      }
      setPreview({valid,invalid,duplicates})
    }catch{setMsg({type:'error',text:tr('CSV формат тохирохгүй байна. Загвар файлыг ашиглана уу (UTF-8, таслалаар, 500 хүртэл мөр).','Invalid CSV. Use the UTF-8 comma-separated template (up to 500 rows).')})}
    finally{setBusy(false)}
  }
  const f=k=>e=>setForm(r=>({...r,[k]:e.target.value}))
  const filtered=(items||[]).filter(r=>matchText([r.make,r.model,r.description,r.source,r.year].join(' ')).includes(matchText(q))).sort((a,b)=>b.observed_at.localeCompare(a.observed_at))
  return <div className="page">
    <div className="row between"><h2>{tr('Зах зээлийн үнийн сан','Market price bank')}</h2><button className="btn small" disabled={busy} onClick={load}>{tr('Дахин ачаалах','Reload')}</button></div>
    <p className="muted">{tr('Үнэгүй судалгаагаар цуглуулсан бодит зар, үнийн саналын сан. Үнэ төгрөгөөр (MNT), эх сурвалж ба огноотой байна. Автоматаар гаднын сайт ухахгүй; эзэмшигчийн хувийн мэдээлэл бүү оруул.','Shared MNT evidence from manually collected listings and quotes. Source and date required. No scraping. Do not enter owner personal information.')}</p>
    <p><a href="https://www.unegui.mn/avto-mashin/" target="_blank" rel="noreferrer">Unegui.mn ↗</a></p>
    {can.admin&&<Section title={form.id?tr('Үнийн бүртгэл засах','Edit price record'):tr('Шинэ жишиг үнэ','New price record')}>
      <fieldset className="plain" disabled={busy||items===null}><div className="grid3">
        <Field label={t('make')}><input maxLength={80} value={form.make} onChange={f('make')}/></Field><Field label={t('model')}><input maxLength={100} value={form.model} onChange={f('model')}/></Field>
        <Field label={t('comp_desc')}><input maxLength={250} value={form.description} onChange={f('description')}/></Field>
        <Field label={t('comp_year')}><input type="number" min="1886" max={new Date().getFullYear()+1} step="1" value={form.year} onChange={f('year')}/></Field>
        <Field label={t('comp_mileage')}><input type="number" min="0" step="1" value={form.mileage??''} onChange={f('mileage')}/></Field>
        <Field label={t('comp_price')}><input type="number" min="1" value={form.price} onChange={f('price')}/></Field>
        <Field label={t('comp_source')}><input maxLength={500} value={form.source} onChange={f('source')} placeholder={tr('Зарын URL / үнийн санал','Listing URL / quote')}/></Field>
        <Field label={tr('Судалсан огноо','Observed date')}><input type="date" max={today()} value={form.observed_at} onChange={f('observed_at')}/></Field>
      </div><div className="row gap wrap" style={{marginTop:10}}><button className="btn primary" onClick={save}>{t('save')}</button><button className="btn" onClick={()=>setForm(fresh())}>{tr('Цэвэрлэх','Clear')}</button></div></fieldset>
    </Section>}
    {can.admin&&<Section title={tr('Excel / CSV-аас олноор оруулах','Bulk import from Excel / CSV')}>
      <p className="muted small">{tr('Загвар татаж Excel дээр бөглөөд CSV UTF-8 хэлбэрээр хадгал. Хоосон загварт зохиомол үнэ байхгүй.','Download the empty template, fill it in Excel and save as CSV UTF-8. No fabricated example prices.')}</p>
      <div className="row gap wrap"><button className="btn small" onClick={()=>downloadCsv('market-bank-template',[MARKET_HEADERS])}>{tr('CSV загвар татах','Download CSV template')}</button><input aria-label={tr('CSV файл','CSV file')} disabled={busy||items===null} type="file" accept=".csv,text/csv" onChange={importFile}/></div>
      {preview&&<div className="alert info">{tr('Оруулах боломжтой','Ready to import')}: {preview.valid.length} · {tr('Алдаатай','Invalid')}: {preview.invalid} · {tr('Давхардсан','Duplicates')}: {preview.duplicates}<div className="row gap wrap"><button className="btn small primary" disabled={busy||!preview.valid.length} onClick={()=>persist([...items,...preview.valid])}>{tr('Шинэ мөрүүдийг хадгалах','Save new records')}</button><button className="btn small" onClick={()=>setPreview(null)}>{tr('Болих','Cancel')}</button></div></div>}
    </Section>}
    {msg&&<p role="status" className={'alert '+msg.type}>{msg.text}</p>}
    <Section title={tr('Бүртгэлтэй жишиг үнэ','Saved market evidence')+' ('+filtered.length+')'} actions={<button className="btn small" disabled={!filtered.length} onClick={()=>downloadCsv('market-bank',[MARKET_HEADERS,...filtered.map(r=>MARKET_HEADERS.map(h=>r[h]))])}>{tr('CSV татах','Export CSV')}</button>}>
      <div className="filters"><input aria-label={t('search')} placeholder={t('search')} value={q} onChange={e=>setQ(e.target.value)}/></div>
      {items===null?<p>{busy?t('loading'):tr('Сан ачаалагдаагүй.','Bank not loaded.')}</p>:<div className="table-wrap"><table><thead><tr>{[t('make')+' / '+t('model'),t('comp_desc'),t('comp_year'),t('comp_mileage'),t('comp_price'),t('comp_source'),tr('Огноо','Date')].map((x,i)=><th key={i}>{x}</th>)}{can.admin&&<th/>}</tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td>{r.make} {r.model}</td><td>{r.description}</td><td>{r.year}</td><td>{r.mileage??'—'}</td><td className="num">{fmtMoney(r.price)}</td><td className="source-cell">{r.source}</td><td>{r.observed_at}</td>{can.admin&&<td><div className="row gap"><button className="btn small" disabled={busy} onClick={()=>setForm({...r})}>{t('edit')}</button><button className="btn small danger" disabled={busy} onClick={()=>{if(confirm(t('confirm_delete')))persist(items.filter(x=>x.id!==r.id))}}>{t('delete')}</button></div></td>}</tr>)}{!filtered.length&&<tr><td colSpan={can.admin?8:7} className="muted">{t('none')}</td></tr>}</tbody></table></div>}
    </Section>
  </div>
}
