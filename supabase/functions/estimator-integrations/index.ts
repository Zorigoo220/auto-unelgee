// Deploy explicitly in Supabase. Secrets must never be put in the public repository.
import { createClient } from 'jsr:@supabase/supabase-js@2'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json'}})
const allowed=['admin','appraiser','uploader','viewer']
const text=(v:unknown,len=100)=>typeof v==='string'?v.trim().slice(0,len):''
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
    return json({ok:false,code:'UNKNOWN_ACTION'},400)
  }catch{return json({ok:false,code:'INTEGRATION_UNAVAILABLE'},502)}
})
