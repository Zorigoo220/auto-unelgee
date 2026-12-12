import { supabase } from './supabase'
import { normalizeVin,isStandardVin } from './workspace'
import { clean, historicalComps, day, catalogItem } from './evidence'
import { quoteItem, findQuotes } from './freeEvidence'
async function vinProxy(vin) {
  const {data,error}=await supabase.functions.invoke('estimator-integrations',{body:{action:'vin',vin}})
  if(error)throw new Error('INTEGRATION_UNAVAILABLE')
  if(!data?.ok)throw new Error(data?.code || 'INTEGRATION_UNAVAILABLE')
  return data
}
export async function decodeVin(value) {
  const vin=normalizeVin(value)
  if(!isStandardVin(vin))throw new Error('VIN_FORMAT')
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  let record
  try{
    const res=await fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(vin)+'?format=json',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})
    if(!res.ok)throw Error('VIN_UNAVAILABLE')
    record=(await res.json()).Results?.[0]
  }catch{
    record=(await vinProxy(vin)).record
  }finally{clearTimeout(timer)}
  if(!record||!clean(record.Make)||!clean(record.Model))throw Error('VIN_NOT_FOUND')
  return {make:clean(record.Make),model:clean(record.Model),model_year:clean(record.ModelYear),trim:clean(record.Trim),engine_cc:Number(record.DisplacementCC)>0?Math.round(Number(record.DisplacementCC)):null,body:clean(record.BodyClass),plant_country:clean(record.PlantCountry),fuel:clean(record.FuelTypePrimary),errorCode:clean(record.ErrorCode),errorText:clean(record.ErrorText)}
}
export async function readCatalog() {
  const {data,error}=await supabase.from('settings').select('value,updated_at').eq('key','parts_catalog').maybeSingle()
  if(error)throw error
  return {items:(Array.isArray(data?.value?.items)?data.value.items:[]).map(catalogItem).filter(Boolean),version:data?.updated_at||null}
}
export async function findHistory(vehicle,excludeId,asOf) {
  const date=day(asOf)||new Date().toISOString().slice(0,10)
  const cutoff=new Date(Date.parse(date)-180*86400000).toISOString().slice(0,10)
  const escapeLike=s=>clean(s).replace(/[\\%_]/g,c=>'\\'+c)
  let query=supabase.from('reports').select('id,report_no,status,valuation_date,cases!inner(make,model),comparables(description,year,mileage,price,source)')
    .eq('status','final').ilike('cases.make',escapeLike(vehicle.make)).ilike('cases.model',escapeLike(vehicle.model)).gte('valuation_date',cutoff).lte('valuation_date',date).order('valuation_date',{ascending:false}).limit(50)
  if(excludeId)query=query.neq('id',excludeId)
  const {data,error}=await query
  if(error)throw error
  return historicalComps(data||[],vehicle,excludeId,date)
}
export async function readMarketBank() {
  const {data,error}=await supabase.from('settings').select('value,updated_at').eq('key','market_bank').maybeSingle()
  if(error)throw error
  const raw=Array.isArray(data?.value?.items)?data.value.items:[]
  return {items:raw.map(r=>quoteItem(r)).filter(Boolean),version:data?.updated_at||null}
}
export async function findBank(vehicle,asOf) {
  const {items}=await readMarketBank()
  return findQuotes(items,vehicle,asOf)
}
