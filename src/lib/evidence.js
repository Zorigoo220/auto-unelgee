// Data-quality rules and import normalization, independent of the UI.
export const clean = v => String(v ?? '').trim()
export const matchText = v => clean(v).toLowerCase().replace(/\s+/g,' ')
export const finite = v => v !== '' && v != null && Number.isFinite(Number(v)) ? Number(v) : null
export const positive = v => finite(v) > 0
export const nonneg = v => finite(v) !== null && finite(v) >= 0
export const day = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v : ''
export const sameVehicle = (a,b) => !!matchText(a.make) && !!matchText(a.model) && matchText(a.make)===matchText(b.make) && matchText(a.model)===matchText(b.model)
export const historyPrefix = '[ARCHIVE]'
export function compKey(r) {
  return JSON.stringify([matchText(r.source).replace(/^\[(archive|bank)\]\s+[^|]*\|\s*/,''),finite(r.year),finite(r.mileage),finite(r.price)])
}
export function uniqueComps(rows) {
  const seen = new Set()
  return rows.filter(r=>{const key=compKey(r);if(seen.has(key))return false;seen.add(key);return true})
}
export function historicalComps(reports,vehicle,excludeId,asOf) {
  const cutoff = new Date(Date.parse(asOf)-180*86400000).toISOString().slice(0,10)
  return uniqueComps(reports.filter(r=>r.id!==excludeId && r.status==='final' && sameVehicle(r.cases||{},vehicle) && day(r.valuation_date)>=cutoff && day(r.valuation_date)<=asOf)
    .flatMap(r=>(r.comparables||[]).filter(c=>positive(c.price)&&clean(c.source)&&!/^\[(ARCHIVE|BANK)\]/i.test(clean(c.source))).map(c=>({
      description:clean(c.description)||[r.cases.make,r.cases.model].join(' '),
      year:finite(c.year)??'',mileage:finite(c.mileage)??'',price:Number(c.price),
      source:historyPrefix+' '+r.report_no+' '+r.valuation_date+' | '+clean(c.source),
      evidenceDate:r.valuation_date
    })))).slice(0,60)
}
export function liveComps(listings,vehicle,now=Date.now()) {
  const cutoff=now-30*86400000
  return uniqueComps((Array.isArray(listings)?listings:[]).filter(r=>{
    if(!r||r.market!=='MN'||r.currency!=='MNT'||!sameVehicle(r,vehicle)||!positive(r.price)||!clean(r.source))return false
    const ts=Date.parse(r.observed_at)
    if(!Number.isFinite(ts)||ts<cutoff||ts>now+86400000)return false
    if(!positive(r.year)||!Number.isInteger(Number(r.year))||Number(r.year)<1886||Number(r.year)>new Date(now).getFullYear()+1)return false
    if(r.mileage!=null&&r.mileage!==''&&(!nonneg(r.mileage)||!Number.isInteger(Number(r.mileage))))return false
    try{return new URL(r.url).protocol==='https:'}catch{return false}
  }).map(r=>({description:[clean(r.make),clean(r.model)].join(' '),year:Number(r.year),mileage:finite(r.mileage)??'',price:Number(r.price),source:clean(r.source)+' | '+new Date(r.observed_at).toISOString().slice(0,10)+' | '+r.url,evidenceDate:new Date(r.observed_at).toISOString().slice(0,10)}))).slice(0,60)
}
export function catalogItem(r) {
  if(!r||!clean(r.name)||!clean(r.source)||!day(r.observed_at)||!nonneg(r.unit_price)||!nonneg(r.labor_hours))return null
  const category=['part','labor','paint','other'].includes(r.category)?r.category:'part'
  if(Number(r.unit_price)===0&&Number(r.labor_hours)===0)return null
  return {id:clean(r.id),name:clean(r.name),sku:clean(r.sku),make:clean(r.make),model:clean(r.model),category,unit_price:Number(r.unit_price),labor_hours:Number(r.labor_hours),source:clean(r.source),observed_at:r.observed_at}
}
export function qualityFlags(vehicle,report,comps,valuation) {
  const valid=(comps||[]).filter(r=>positive(r.price))
  const flags=[]
  if(!positive(vehicle.manufacture_year))flags.push('year')
  if(!nonneg(vehicle.mileage))flags.push('mileage')
  if(!positive(report.new_price)&&!valid.length)flags.push('basis')
  if(valid.length<3)flags.push('sample')
  if(valid.some(r=>!clean(r.source)))flags.push('sources')
  if(uniqueComps(valid).length<valid.length)flags.push('duplicates')
  if(valid.some(r=>!positive(r.year)||!nonneg(r.mileage)))flags.push('comparisonFields')
  if((valuation?.stats?.adjusted?.cv??0)>0.25)flags.push('dispersion')
  if(valuation?.invalidWeights)flags.push('weights')
  return flags
}
// Allowlist numeric aggregates only. Never send VIN, registration, owner or source text to AI.
export function aiSummary(vehicle,report,v,comps) {
  const s=v?.stats?.adjusted||{}
  return {year:finite(vehicle.manufacture_year),mileage:finite(vehicle.mileage),basePrice:finite(report.new_price),costValue:finite(v?.costValue),marketValue:finite(v?.marketValue),repairTotal:finite(v?.repair?.total),finalValue:finite(v?.finalValue),sampleSize:finite(s.n),median:finite(s.median),minimum:finite(s.min),maximum:finite(s.max),cv:finite(s.cv),missingSources:(comps||[]).filter(r=>positive(r.price)&&!clean(r.source)).length}
}
