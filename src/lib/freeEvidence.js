// Free, local evidence and report drafting. Never calls a metered API.
import {clean,matchText,finite,positive,nonneg,sameVehicle,uniqueComps,qualityFlags} from './evidence.js'
export function validDate(value){
  const s=clean(value)
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return ''
  const time=Date.parse(s)
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===s?s:''
}
export function quoteItem(row,today=new Date().toISOString().slice(0,10)){
  if(!row)return null
  const id=clean(row.id),make=clean(row.make),model=clean(row.model),source=clean(row.source)
  const date=validDate(row.observed_at),year=finite(row.year),price=finite(row.price)
  const mileage=row.mileage===''||row.mileage==null?null:finite(row.mileage)
  if(!id||!make||!model||!source||!date||date>today||!Number.isInteger(year)||year<1886||year>Number(today.slice(0,4))+1||!positive(price))return null
  if(row.mileage!==''&&row.mileage!=null&&(!nonneg(mileage)||!Number.isInteger(mileage)))return null
  if(make.length>80||model.length>100||source.length>500||clean(row.description).length>250)return null
  return {id,make,model,description:clean(row.description),year,mileage,price,source,observed_at:date}
}
export function findQuotes(items,vehicle,asOf){
  const date=validDate(asOf)||new Date().toISOString().slice(0,10)
  const cutoff=new Date(Date.parse(date)-90*86400000).toISOString().slice(0,10)
  return uniqueComps(items.map(r=>quoteItem(r,date)).filter(r=>r&&sameVehicle(r,vehicle)&&r.observed_at>=cutoff)
    .sort((a,b)=>b.observed_at.localeCompare(a.observed_at))
    .map(r=>({description:r.description||[r.make,r.model].join(' '),year:r.year,mileage:r.mileage??'',price:r.price,source:'[BANK] '+r.observed_at+' | '+r.source,evidenceDate:r.observed_at}))).slice(0,60)
}
export const quoteKey=r=>JSON.stringify([matchText(r.make),matchText(r.model),r.year,r.mileage,r.price,matchText(r.source),r.observed_at])
export function makeDraft(vehicle,report,comps,v,lang='mn'){
  if(!v||v.invalidWeights||v.finalValue==null||!Number.isFinite(Number(v.finalValue)))return ''
  const mn=lang==='mn',money=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:0})+' ₮'
  const title=mn?'ҮНЭЛГЭЭНИЙ ДҮГНЭЛТИЙН НООРОГ — мэргэжлийн хяналт шаардлагатай':'DRAFT APPRAISAL CONCLUSION — professional review required'
  const out=[title]
  const car=[clean(vehicle.make),clean(vehicle.model),positive(vehicle.manufacture_year)?vehicle.manufacture_year:''].filter(Boolean).join(' ')
  if(car)out.push((mn?'Тээврийн хэрэгсэл: ':'Vehicle: ')+car+'.')
  if(validDate(report.valuation_date))out.push((mn?'Үнэлгээний огноо: ':'Valuation date: ')+report.valuation_date+'.')
  if(v.costValue!=null&&Number.isFinite(Number(v.costValue)))out.push((mn?'Өртгийн аргын тооцоолсон үнэ: ':'Cost approach value: ')+money(v.costValue)+'.')
  if(v.marketValue!=null&&Number.isFinite(Number(v.marketValue)))out.push((mn?'Зах зээлийн аргын тооцоолсон үнэ: ':'Market approach value: ')+money(v.marketValue)+'.')
  if(v.costValue!=null&&v.marketValue!=null){
    const m=Number(v.params?.weight_market),c=Number(v.params?.weight_cost)
    if(Number.isFinite(m+c)&&m+c>0)out.push((mn?'Аргын жин (зах зээл / өртөг): ':'Method weights (market / cost): ')+(100*m/(m+c)).toFixed(1)+'% / '+(100*c/(m+c)).toFixed(1)+'%.')
  }
  if(v.repair?.total!=null&&Number.isFinite(Number(v.repair.total)))out.push((mn?'Засварын тооцоолсон зардал: ':'Estimated repair cost: ')+money(v.repair.total)+(v.params?.deduct_repairs?(mn?' (үнэлгээний тооцоонд хассан).':' (deducted in the valuation).'):(mn?' (үнэлгээнээс хасаагүй).':' (not deducted).')))
  out.push((mn?'Оруулсан өгөгдөл, сонгосон параметрээр гарсан эцсийн дүн: ':'Computed result from the entered data and configured parameters: ')+money(v.finalValue)+'.')
  const s=v.stats?.adjusted
  if(s?.n)out.push((mn?'Тохируулсан жишгийн тоо: ':'Adjusted comparable count: ')+s.n+(s.median!=null?(mn?'; медиан: ':'; median: ')+money(s.median):'')+'.')
  const flags=qualityFlags(vehicle,report,comps,v)
  const labels={year:['үйлдвэрлэсэн он','manufacture year'],mileage:['гүйлт','mileage'],basis:['үнийн суурь','price basis'],sample:['жишгийн тоо цөөн','small comparable sample'],sources:['эх сурвалж дутуу','missing sources'],duplicates:['давхардсан жишиг','duplicate comparables'],comparisonFields:['жишгийн он/гүйлт','comparable year/mileage'],dispersion:['жишгийн үнийн хэлбэлзэл өндөр','high price dispersion'],weights:['аргын жин','method weights']}
  if(flags.length)out.push((mn?'Нэмэлт шалгалт шаардлагатай: ':'Further verification required: ')+flags.map(k=>labels[k]?.[mn?0:1]||k).join(', ')+'.')
  if((comps||[]).some(c=>/^\[(ARCHIVE|BANK)\]/.test(clean(c.source))))out.push(mn?'Сан, архивын жишиг нь одоогийн борлуулалтын үнийг батлахгүй. Огноо, эх сурвалж, нөхцөлийг нягтална.':'Stored and historical asking prices do not prove current sale prices. Verify dates, sources and conditions.')
  out.push(mn?'Энэхүү ноорог нь зөвхөн автоматаар үүсгэсэн тооцооны хураангуй бөгөөд үнэлгээчний баталгаажуулалтыг орлохгүй.':'This automatically generated calculation summary does not replace an appraiser’s verification.')
  return out.join('\n\n')
}
// RFC-style CSV parser for small, UTF-8 spreadsheets. Supports quoted commas/newlines and escaped quotes.
export function parseCsv(text){
  if(typeof text!=='string'||text.length>500000)throw Error('SIZE')
  const src=text.replace(/^\uFEFF/,'')
  const rows=[];let row=[],cell='',quoted=false,closed=false
  const push=()=>{row.push(cell);cell='';closed=false}
  const end=()=>{push();if(row.some(s=>s.trim()))rows.push(row);row=[]}
  for(let i=0;i<src.length;i++){
    const ch=src[i]
    if(quoted){if(ch==='"'){if(src[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=ch;continue}
    if(ch===','){push();continue}
    if(ch==='\r'||ch==='\n'){if(ch==='\r'&&src[i+1]==='\n')i++;end();continue}
    if(closed)throw Error('CSV_FORMAT')
    if(ch==='"'){if(cell.length)throw Error('CSV_FORMAT');quoted=true;continue}
    cell+=ch
  }
  if(quoted)throw Error('CSV_FORMAT')
  if(row.length||cell.length||closed)end()
  if(!rows.length)return []
  const headers=rows.shift().map(matchText)
  if(new Set(headers).size!==headers.length||headers.some(h=>!h))throw Error('CSV_HEADERS')
  if(rows.some(r=>r.length!==headers.length))throw Error('CSV_COLUMNS')
  if(rows.length>500)throw Error('CSV_ROWS')
  return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]])))
}
export const MARKET_HEADERS=['make','model','description','year','mileage','price','source','observed_at']
