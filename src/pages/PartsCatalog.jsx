import {useEffect,useState} from 'react'
import {useAuth} from '../lib/auth'
import {useI18n,fmtMoney} from '../lib/i18n'
import {supabase} from '../lib/supabase'
import {Field,Section} from '../components/ui'
import {readCatalog} from '../lib/evidenceApi'
import {catalogItem,matchText} from '../lib/evidence'
import {downloadCsv} from '../lib/workspace'

const fresh=()=>({id:'',name:'',sku:'',make:'',model:'',category:'part',unit_price:'',labor_hours:0,source:'',observed_at:new Date().toISOString().slice(0,10)})
export default function PartsCatalog(){
  const {can}=useAuth(),{t,lang}=useI18n(),tr=(mn,en)=>lang==='mn'?mn:en
  const [items,setItems]=useState(null),[version,setVersion]=useState(null),[form,setForm]=useState(fresh),[q,setQ]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState(null)
  async function load(){setBusy(true);setMsg(null);try{const r=await readCatalog();setItems(r.items);setVersion(r.version)}catch(e){setMsg({type:'error',text:e.message||tr('Сан ачаалсангүй.','Catalog unavailable.')})}finally{setBusy(false)}}
  useEffect(()=>{load()},[])
  async function persist(next){
    if(!can.admin||busy||items===null)return false
    setBusy(true);setMsg(null)
    try{
      const payload={key:'parts_catalog',value:{items:next},updated_at:new Date().toISOString()}
      const res=version?await supabase.from('settings').update(payload).eq('key','parts_catalog').eq('updated_at',version).select('updated_at').maybeSingle():await supabase.from('settings').insert(payload).select('updated_at').single()
      if(res.error||!res.data)throw Error(res.error?.message||tr('Өөр хэрэглэгч санг шинэчилсэн. Дахин ачаална уу.','Catalog changed; reload before saving.'))
      setItems(next);setVersion(res.data.updated_at);setMsg({type:'ok',text:t('saved')});return true
    }catch(e){setMsg({type:'error',text:e.message});return false}
    finally{setBusy(false)}
  }
  async function save(){
    const entry=catalogItem({...form,id:form.id||crypto.randomUUID()})
    if(!entry||entry.observed_at>new Date().toISOString().slice(0,10)){setMsg({type:'error',text:tr('Нэр, бодит нэгж үнэ эсвэл ажлын цаг, эх сурвалж, огноо шаардлагатай.','Name, verified unit price or labor hours, source and date are required.')});return}
    const next=items.some(r=>r.id===entry.id)?items.map(r=>r.id===entry.id?entry:r):[...items,entry]
    if(next.length>2000){setMsg({type:'error',text:tr('Сангийн дээд хэмжээ 2000 мөр.','Catalog limit: 2000 entries.')});return}
    if(await persist(next))setForm(fresh())
  }
  const filtered=(items||[]).filter(r=>matchText([r.name,r.sku,r.make,r.model,r.source].join(' ')).includes(matchText(q)))
  const f=k=>e=>setForm(r=>({...r,[k]:e.target.value}))
  return <div className="page"><div className="row between"><h2>{tr('Сэлбэгийн нэгдсэн сан','Shared parts catalog')}</h2><button className="btn small" onClick={load} disabled={busy}>{tr('Дахин ачаалах','Reload')}</button></div>
    <p className="muted">{tr('Байгууллагын баталгаатай үнэ, эх сурвалж, огноо. Бүх эрхтэй хэрэглэгч харж, зөвхөн админ засна. Зохиомол үнэ оруулаагүй.','Organization-wide verified prices, sources and dates. Authorized users can view; admins edit. No fabricated prices are preloaded.')}</p>
    {can.admin&&<Section title={form.id?tr('Бүртгэл засах','Edit item'):tr('Шинэ сэлбэг / ажил','New part / operation')}>
      <fieldset className="plain" disabled={busy||items===null}><div className="grid3">
        <Field label={t('r_name')}><input maxLength={180} value={form.name} onChange={f('name')}/></Field><Field label={tr('Сэлбэгийн код / OEM','Part code / OEM')}><input maxLength={80} value={form.sku} onChange={f('sku')}/></Field>
        <Field label={t('r_category')}><select value={form.category} onChange={f('category')}>{['part','labor','paint','other'].map(c=><option key={c} value={c}>{t('cat_'+c)}</option>)}</select></Field>
        <Field label={t('make')}><input maxLength={60} value={form.make} onChange={f('make')}/></Field><Field label={t('model')}><input maxLength={60} value={form.model} onChange={f('model')}/></Field>
        <Field label={t('r_unit')}><input type="number" min="0" step="any" value={form.unit_price} onChange={f('unit_price')}/></Field><Field label={t('r_hours')}><input type="number" min="0" step="any" value={form.labor_hours} onChange={f('labor_hours')}/></Field>
        <Field label={t('comp_source')}><input maxLength={300} placeholder={tr('Нийлүүлэгч, үнийн санал, холбоос','Supplier, quote, URL')} value={form.source} onChange={f('source')}/></Field><Field label={tr('Үнэ шалгасан огноо','Price observed date')}><input type="date" max={new Date().toISOString().slice(0,10)} value={form.observed_at} onChange={f('observed_at')}/></Field>
      </div><div className="row gap wrap" style={{marginTop:10}}><button className="btn primary" onClick={save}>{t('save')}</button><button className="btn" onClick={()=>setForm(fresh())}>{tr('Цэвэрлэх','Clear')}</button></div></fieldset>
    </Section>}
    {msg&&<p role="status" className={'alert '+msg.type}>{msg.text}</p>}
    <Section title={tr('Бүртгэлтэй сэлбэг','Catalog items')+' ('+filtered.length+')'} actions={<button className="btn small" disabled={!filtered.length} onClick={()=>downloadCsv('parts-catalog',[[t('r_name'),'OEM',t('make'),t('model'),t('r_category'),t('r_unit'),t('r_hours'),t('comp_source'),tr('Огноо','Date')],...filtered.map(r=>[r.name,r.sku,r.make,r.model,t('cat_'+r.category),r.unit_price,r.labor_hours,r.source,r.observed_at])])}>{tr('CSV татах','Export CSV')}</button>}>
      <div className="filters"><input placeholder={t('search')} value={q} onChange={e=>setQ(e.target.value)} aria-label={t('search')}/></div>
      {items===null?<p>{busy?t('loading'):tr('Сан ачаалагдаагүй.','Catalog not loaded.')}</p>:<div className="table-wrap"><table><thead><tr>{[t('r_name'),'OEM',t('make')+' / '+t('model'),t('r_unit'),t('r_hours'),t('comp_source'),tr('Огноо','Date')].map(x=><th key={x}>{x}</th>)}{can.admin&&<th/>}</tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td>{r.name}<div className="muted small">{t('cat_'+r.category)}</div></td><td>{r.sku}</td><td>{r.make} {r.model}</td><td className="num">{fmtMoney(r.unit_price)}</td><td>{r.labor_hours}</td><td className="source-cell">{r.source}</td><td>{r.observed_at}</td>{can.admin&&<td><div className="row gap"><button className="btn small" disabled={busy} onClick={()=>setForm({...r})}>{t('edit')}</button><button className="btn small danger" disabled={busy} onClick={()=>{if(confirm(t('confirm_delete')))persist(items.filter(x=>x.id!==r.id))}}>{t('delete')}</button></div></td>}</tr>)}{!filtered.length&&<tr><td colSpan={can.admin?8:7} className="muted">{t('none')}</td></tr>}</tbody></table></div>}
    </Section>
  </div>
}
