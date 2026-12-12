import { useEffect, useState } from 'react'
import { useI18n, fmtMoney } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { DEFAULT_PARAMS, CONDITIONS, computeValuation, adjustComparable, repairLineTotal } from '../lib/valuation'
import { Field, Section, Kpi } from '../components/ui'
import { normalizeVin, isStandardVin, nonNegative, downloadCsv } from '../lib/workspace'

const blankComp = () => ({description:'', year:'', mileage:'', price:'', source:''})
const blankPart = () => ({category:'part', name:'', qty:1, unit_price:'', labor_hours:0})
const blankForm = () => ({manufacture_year:'', mileage:'', new_price:'', condition_grade:'good'})
export default function Workspace() {
  const {t, lang} = useI18n()
  const tr = (mn,en) => lang === 'mn' ? mn : en
  const [form,setForm] = useState(blankForm)
  const [comps,setComps] = useState([blankComp()])
  const [parts,setParts] = useState([blankPart()])
  const [vin,setVin] = useState('')
  const [params,setParams] = useState(null)
  const [settingsError,setSettingsError] = useState(false)
  const [checked,setChecked] = useState(false)
  useEffect(() => {
    let active = true
    supabase.from('settings').select('value').eq('key','valuation').maybeSingle().then(({data,error}) => {
      if (!active) return
      setSettingsError(Boolean(error || !data))
      setParams({...DEFAULT_PARAMS,...(data?.value || {})})
    }).catch(() => {if(active){setSettingsError(true);setParams(DEFAULT_PARAMS)}})
    return () => { active = false }
  },[])
  const update = k => e => setForm(f=>({...f,[k]:e.target.value}))
  const edit = (setter,i,k) => e => setter(rows=>rows.map((r,j)=>i===j?{...r,[k]:e.target.value}:r))
  const remove = (setter,i) => setter(rows=>rows.filter((_,j)=>j!==i))
  const compRows = comps.filter(r=>r.price!=='' || r.description || r.source || r.year!=='' || r.mileage!=='')
  const partRows = parts.filter(r=>r.name || r.unit_price!=='' || Number(r.labor_hours)!==0)
  const maxYear = new Date().getFullYear()+1
  const yearValid = y => y==='' || (Number.isInteger(Number(y)) && Number(y)>=1886 && Number(y)<=maxYear)
  const validOptional = x => x==='' || nonNegative(x)
  const valid = yearValid(form.manufacture_year) && validOptional(form.mileage) && validOptional(form.new_price)
    && compRows.every(r=>nonNegative(r.price) && Number(r.price)>0 && yearValid(r.year) && validOptional(r.mileage))
    && partRows.every(r=>r.name.trim() && nonNegative(r.qty) && Number(r.qty)>0 && validOptional(r.unit_price) && validOptional(r.labor_hours) && (r.unit_price!=='' || Number(r.labor_hours)>0))
  const hasBasis = (nonNegative(form.new_price) && Number(form.new_price)>0) || compRows.length>0
  const v = params && valid && hasBasis ? computeValuation({vehicle:form,report:{...form,new_price:Number(form.new_price)>0?form.new_price:null},comparables:compRows,repairs:partRows,params}) : null
  const numInput = (value,onChange,label,extra={}) => <input type="number" min="0" step="any" value={value} onChange={onChange} aria-label={label} {...extra}/>
  function exportResult() {
    if(!v || v.invalidWeights || v.finalValue==null) return
    downloadCsv('quick-estimate',[[tr('Урьдчилсан тооцоо (албан ёсны тайлан биш)','Preliminary estimate (not an official report)')],[t('manufacture_year'),form.manufacture_year],[t('mileage'),form.mileage],[t('new_price'),form.new_price],[t('cost_value'),v.costValue],[t('market_value'),v.marketValue],[t('repair_total'),v.repair.total],[t('final_value'),v.finalValue],[],[t('comp_desc'),t('comp_year'),t('comp_mileage'),t('comp_price'),t('comp_adjusted'),t('comp_source')],...compRows.map(r=>[r.description,r.year,r.mileage,Number(r.price),adjustComparable(r,{year:form.manufacture_year,mileage:form.mileage},v.params),r.source]),[],[t('r_name'),t('r_qty'),t('r_unit'),t('r_hours'),t('r_total')],...partRows.map(r=>[r.name,r.qty,r.unit_price,r.labor_hours,repairLineTotal(r,v.params)])])
  }
  return <div className="page">
    <div className="row between wrap"><h2>{tr('Үнэлгээний багажууд','Estimator tools')}</h2><button className="btn small" onClick={()=>{setForm(blankForm());setComps([blankComp()]);setParts([blankPart()]);setVin('');setChecked(false)}}>{tr('Шинээр эхлэх','Reset')}</button></div>
    <p className="muted">{tr('Хэрэг үүсгэхгүйгээр үнэ, зах зээлийн жишиг, засварын зардлыг туршиж тооцно. Мэдээлэл хадгалагдахгүй.','Try vehicle values, market comparisons and repair costs without creating a case. Inputs are not saved.')}</p>
    <Section title={tr('VIN дугаарын формат шалгах','VIN format check')}>
      <div className="row gap wrap"><input className="vin-input" value={vin} onChange={e=>{setVin(normalizeVin(e.target.value));setChecked(false)}} placeholder="17-character VIN" aria-label="VIN" autoComplete="off"/><button className="btn" onClick={()=>setChecked(true)} disabled={!vin}>{tr('Шалгах','Check')}</button></div>
      {checked && <p role="status" className={'alert '+(isStandardVin(vin)?'ok':'info')}>{isStandardVin(vin)?tr('17 тэмдэгттэй VIN-ийн формат тохирч байна. Энэ нь автомашины бүртгэл, түүхийг баталгаажуулахгүй.','The 17-character VIN format is valid. This does not verify the vehicle registration or history.'):tr('Стандарт VIN нь 17 тэмдэгттэй бөгөөд I, O, Q үсэггүй. Япон явах эд ангийн дугаар өөр форматтай байж болно.','A standard VIN has 17 characters and excludes I, O and Q. Japanese chassis numbers may use a different format.')}</p>}
    </Section>
    <Section title={tr('Шуурхай урьдчилсан үнэлгээ','Quick preliminary estimate')}>
      {settingsError && <p className="alert info">{tr('Байгууллагын параметр ачаалагдаагүй тул үндсэн параметрээр тооцож байна.','Organization parameters unavailable; default parameters are used.')}</p>}
      <div className="grid3">
        <Field label={t('manufacture_year')}>{numInput(form.manufacture_year,update('manufacture_year'),t('manufacture_year'),{min:1886,max:maxYear,step:1})}</Field>
        <Field label={t('mileage')}>{numInput(form.mileage,update('mileage'),t('mileage'),{step:1})}</Field>
        <Field label={t('new_price')}>{numInput(form.new_price,update('new_price'),t('new_price'))}</Field>
        <Field label={t('condition_grade')}><select value={form.condition_grade} onChange={update('condition_grade')}>{CONDITIONS.map(c=><option key={c} value={c}>{t('c_'+c)}</option>)}</select></Field>
      </div>
    </Section>
    <Section title={t('comparables')} actions={<button className="btn small" onClick={()=>setComps(r=>[...r,blankComp()])}>+ {t('add')}</button>}>
      <p className="muted small">{tr('Бодит зарын үнэ, он, гүйлт, эх сурвалжаа өөрөө оруулна.','Enter verified listing prices, model years, mileage and sources yourself.')}</p>
      <div className="table-wrap"><table className="edit workspace-table"><thead><tr>{['comp_desc','comp_year','comp_mileage','comp_price','comp_source','comp_adjusted'].map(k=><th key={k}>{t(k)}</th>)}<th/></tr></thead><tbody>
      {comps.map((r,i)=><tr key={i}>
        <td><input aria-label={t('comp_desc')} value={r.description} onChange={edit(setComps,i,'description')}/></td>
        <td>{numInput(r.year,edit(setComps,i,'year'),t('comp_year'),{min:1886,max:maxYear,step:1})}</td>
        <td>{numInput(r.mileage,edit(setComps,i,'mileage'),t('comp_mileage'))}</td>
        <td>{numInput(r.price,edit(setComps,i,'price'),t('comp_price'))}</td>
        <td><input aria-label={t('comp_source')} value={r.source} onChange={edit(setComps,i,'source')}/></td>
        <td className="num">{v && nonNegative(r.price)?fmtMoney(adjustComparable(r,{year:form.manufacture_year,mileage:form.mileage},v.params)):'—'}</td>
        <td><button className="btn small danger" aria-label={t('delete')} onClick={()=>remove(setComps,i)}>×</button></td>
      </tr>)}</tbody></table></div>
    </Section>
    <Section title={t('repairs')} actions={<button className="btn small" onClick={()=>setParts(r=>[...r,blankPart()])}>+ {t('add')}</button>}>
      <div className="table-wrap"><table className="edit workspace-table"><thead><tr>{['r_category','r_name','r_qty','r_unit','r_hours','r_total'].map(k=><th key={k}>{t(k)}</th>)}<th/></tr></thead><tbody>
      {parts.map((r,i)=><tr key={i}>
        <td><select aria-label={t('r_category')} value={r.category} onChange={edit(setParts,i,'category')}>{['part','labor','paint','other'].map(c=><option key={c} value={c}>{t('cat_'+c)}</option>)}</select></td>
        <td><input aria-label={t('r_name')} value={r.name} onChange={edit(setParts,i,'name')}/></td>
        <td>{numInput(r.qty,edit(setParts,i,'qty'),t('r_qty'))}</td>
        <td>{numInput(r.unit_price,edit(setParts,i,'unit_price'),t('r_unit'))}</td>
        <td>{numInput(r.labor_hours,edit(setParts,i,'labor_hours'),t('r_hours'))}</td>
        <td className="num">{params&&nonNegative(r.qty)&&validOptional(r.unit_price)&&validOptional(r.labor_hours)?fmtMoney(repairLineTotal(r,params)):'—'}</td>
        <td><button className="btn small danger" aria-label={t('delete')} onClick={()=>remove(setParts,i)}>×</button></td>
      </tr>)}</tbody></table></div>
    </Section>
    {!valid && <div className="alert error" role="alert">{tr('Оруулсан он, үнэ, гүйлт, сэлбэгийн нэр, тоо хэмжээ болон ажлын цагийг шалгана уу.','Check model years, prices, mileage, part names, quantities and labor hours.')}</div>}
    {!hasBasis && <p className="muted">{tr('Тооцоо гаргахын тулд суурь үнэ эсвэл нэгээс дээш жишиг үнэ оруулна уу.','Enter a positive base price or at least one comparable price.')}</p>}
    {v?.invalidWeights && <div className="alert error">{tr('Аргын жинг тохиргооноос шалгана уу.','Check the valuation method weights in settings.')}</div>}
    {v && !v.invalidWeights && <Section title={tr('Урьдчилсан үр дүн','Preliminary result')} actions={<button className="btn small" onClick={exportResult}>{tr('CSV татах','Export CSV')}</button>}>
      <div className="kpis"><Kpi label={t('cost_value')} value={fmtMoney(v.costValue)}/><Kpi label={t('market_value')} value={fmtMoney(v.marketValue)}/><Kpi label={t('repair_total')} value={fmtMoney(v.repair.total)}/><div className="kpi hero"><div className="kpi-label">{t('final_value')}</div><div className="kpi-value">{fmtMoney(v.finalValue)}</div></div></div>
      <p className="muted small">{tr('Урьдчилсан тооцоо нь мэргэжлийн баталгаажсан тайлан биш.','This preliminary estimate is not a certified appraisal report.')}{compRows.length>0 && ' '+tr('Жишгийн тоо: ','Comparables: ')+compRows.length}</p>
    </Section>}
  </div>
}
