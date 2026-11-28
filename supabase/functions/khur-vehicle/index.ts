// ХУР (Төрийн мэдээлэл солилцооны систем) — тээврийн хэрэгслийн мэдээлэл татах холболтын цэг.
// KHUR (state data exchange) vehicle lookup — pluggable integration point.
//
// ХУР-ын XYP сервисүүд нь гэрээ байгуулсан хуулийн этгээдэд л нээгддэг бөгөөд
// хүсэлт бүрийг байгууллагын тоон гарын үсэг/сертификат, access token-оор баталгаажуулдаг.
// Эрх авсны дараа Supabase → Edge Functions → Secrets хэсэгт дараахыг тохируулна:
//   KHUR_ENDPOINT      — ХУР-аас олгосон тээврийн хэрэгслийн сервисийн хаяг (жишээ нь WS100401_getVehicleInfo)
//   KHUR_ACCESS_TOKEN  — ХУР-аас олгосон access token
//   KHUR_KEY_PEM       — (шаардлагатай бол) хүсэлтэд гарын үсэг зурах хувийн түлхүүр
// Тохируулаагүй үед функц { ok:false } буцааж, апп гараар бөглөхийг санал болгоно.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Map a KHUR vehicle record to our `cases` columns. Adjust field names to the
// actual response schema once the service contract is signed.
function mapVehicle(r: Record<string, any>) {
  return {
    plate_number: r.plateNumber ?? null,
    vin: r.cabinNumber ?? r.vin ?? null,
    make: r.markName ?? r.mark ?? null,
    model: r.modelName ?? r.model ?? null,
    color: r.colorName ?? r.color ?? null,
    manufacture_year: r.buildYear ? Number(r.buildYear) : null,
    import_year: r.importDate ? Number(String(r.importDate).slice(0, 4)) : null,
    engine_cc: r.capacity ? Number(r.capacity) : null,
    fuel_type: r.fuelType ?? null,
    body_type: r.type ?? null,
    country_of_origin: r.countryName ?? null,
    certificate_no: r.certificateNumber ?? null,
    owner_name: [r.ownerLastName, r.ownerFirstName].filter(Boolean).join(' ') || null,
    owner_register: r.ownerRegnum ?? null,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return json({ ok: true })
  try {
    // only signed-in staff may call
    const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: role } = await supa.rpc('my_role')
    if (!['admin', 'uploader', 'appraiser'].includes(role)) return json({ ok: false, message: 'forbidden' }, 403)

    const { plate_number, vin } = await req.json().catch(() => ({}))
    const endpoint = Deno.env.get('KHUR_ENDPOINT')
    const token = Deno.env.get('KHUR_ACCESS_TOKEN')
    if (!endpoint || !token) {
      return json({ ok: false, configured: false, message: 'ХУР холболт тохируулагдаагүй байна / KHUR integration not configured' })
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accessToken: token, timeStamp: String(Math.floor(Date.now() / 1000)) },
      body: JSON.stringify({ plateNumber: plate_number, cabinNumber: vin }),
    })
    if (!res.ok) return json({ ok: false, message: `KHUR error ${res.status}` }, 502)
    const raw = await res.json()
    const rec = raw?.response ?? raw?.result ?? raw
    const vehicle = Object.fromEntries(Object.entries(mapVehicle(rec)).filter(([, v]) => v != null && v !== ''))
    return json({ ok: true, vehicle, raw })
  } catch (e) {
    return json({ ok: false, message: String(e) }, 500)
  }
})
