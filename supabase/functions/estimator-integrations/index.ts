// Deploy explicitly in Supabase. Secrets must never be put in the public repository.
import { createClient } from 'jsr:@supabase/supabase-js@2'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json'}})
const allowed=['admin','appraiser','uploader','viewer']
const n=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12?v:null
const text=(v:unknown,len=100)=>typeof v==='string'?v.trim().slice(0,len):''
const aiKeys=['year','mileage','basePrice','costValue','marketValue','repairTotal','finalValue','sampleSize','median','minimum','maximum','cv','missingSources']
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return json({ok:true})
  if(req.method!=='POST')return json({ok:false,code:'METHOD'},405)
  try{
    const auth=req.headers.get('Authorization')||''
    if(!auth.startsWith('Bearer '))return json({ok:false,code:'AUTH'},401)
    const supa=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}})
    const {data:role,error}=await supa.rpc('my_role')
    if(error||!allowed.includes(role))return json({ok:false,code:'FORBIDDEN'},403)
    const raw=await req.text()
    if(raw.length>8000)return json({ok:false,code:'TOO_LARGE'},413)
    const body=JSON.parse(raw)
    if(body.action==='vin'){
      const vin=text(body.vin,20).toUpperCase()
      if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))return json({ok:false,code:'VIN_FORMAT'})
      const res=await fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(vin)+'?format=json',{signal:AbortSignal.timeout(15000)})
      if(!res.ok)return json({ok:false,code:'VIN_UNAVAILABLE'})
      const record=(await res.json())?.Results?.[0]
      if(!record)return json({ok:false,code:'VIN_NOT_FOUND'})
      const keys=['Make','Model','ModelYear','Trim','DisplacementCC','BodyClass','PlantCountry','FuelTypePrimary','ErrorCode','ErrorText']
      return json({ok:true,record:Object.fromEntries(keys.map(k=>[k,text(record[k],500)]))})
    }
    if(body.action==='market'){
      if(!['admin','appraiser'].includes(role))return json({ok:false,code:'FORBIDDEN'},403)
      const endpoint=Deno.env.get('MARKET_DATA_URL'),token=Deno.env.get('MARKET_DATA_TOKEN')
      if(!endpoint||!token)return json({ok:false,code:'MARKET_NOT_CONFIGURED'})
      const url=new URL(endpoint)
      if(url.protocol!=='https:')return json({ok:false,code:'MARKET_NOT_CONFIGURED'})
      const make=text(body.make,80),model=text(body.model,100)
      if(!make||!model)return json({ok:false,code:'BAD_QUERY'})
      const res=await fetch(url,{method:'POST',redirect:'error',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({make,model,year:n(body.year),market:'MN',currency:'MNT',limit:60}),signal:AbortSignal.timeout(20000)})
      if(!res.ok)return json({ok:false,code:'MARKET_UNAVAILABLE'})
      const data=await res.json()
      const norm=(v:unknown)=>text(v,100).toLowerCase().replace(/\s+/g,' ')
      const listings=(Array.isArray(data.listings)?data.listings:[]).slice(0,200).filter((r:any)=>r&&r.market==='MN'&&r.currency==='MNT'&&norm(r.make)===norm(make)&&norm(r.model)===norm(model)&&Number.isFinite(Date.parse(r.observed_at))&&Date.parse(r.observed_at)>=Date.now()-30*86400000&&Date.parse(r.observed_at)<=Date.now()+86400000&&typeof r.price==='number'&&r.price>0&&Number.isFinite(r.price)&&text(r.source,200)&&(()=>{try{return new URL(r.url).protocol==='https:'}catch{return false}})()).slice(0,60).map((r:any)=>({make:text(r.make),model:text(r.model),year:n(r.year),mileage:n(r.mileage),price:n(r.price),currency:'MNT',market:'MN',source:text(r.source,200),url:text(r.url,500),observed_at:text(r.observed_at,40)}))
      return json({ok:true,listings})
    }
    if(body.action==='ai'){
      // Admin only, so metered API access is not exposed to all staff.
      if(role!=='admin')return json({ok:false,code:'FORBIDDEN'},403)
      const key=Deno.env.get('OPENAI_API_KEY'),model=Deno.env.get('OPENAI_MODEL')
      if(!key||!model)return json({ok:false,code:'AI_NOT_CONFIGURED'})
      const summary=Object.fromEntries(aiKeys.map(k=>[k,n(body.summary?.[k])]))
      if(summary.finalValue===null)return json({ok:false,code:'NO_ESTIMATE'})
      const lang=body.lang==='mn'?'Mongolian':'English'
      const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,store:false,max_output_tokens:900,instructions:'You assist a professional vehicle appraiser. Write in '+lang+'. Review only the supplied numeric MNT estimate and statistics. State data limitations, discrepancies and verification steps. Never invent listings, facts or prices, never replace the computed final value, never certify an appraisal. No personal data. Output a short draft for human review, not a final report.',input:JSON.stringify(summary)}),signal:AbortSignal.timeout(45000)})
      if(!res.ok)return json({ok:false,code:'AI_UNAVAILABLE'})
      const data=await res.json()
      const answer=(data.output||[]).flatMap((o:any)=>o.type==='message'&&Array.isArray(o.content)?o.content:[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join('\n').trim().slice(0,6000)
      return answer?json({ok:true,text:answer}):json({ok:false,code:'AI_EMPTY'})
    }
    return json({ok:false,code:'UNKNOWN_ACTION'},400)
  }catch{return json({ok:false,code:'INTEGRATION_UNAVAILABLE'},502)}
})
