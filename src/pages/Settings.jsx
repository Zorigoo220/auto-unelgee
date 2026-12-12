import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { validWeights, weightMessage, DEFAULT_PARAMS, CONDITIONS } from '../lib/valuation'
import { Field, Section } from '../components/ui'

const NUM_KEYS = [
  'first_year_depreciation', 'annual_depreciation', 'residual_floor', 'expected_km_per_year',
  'mileage_adj_per_1000km', 'mileage_adj_cap', 'comp_year_adj', 'comp_mileage_adj_per_10000km',
  'weight_market', 'weight_cost', 'labor_rate',
]
const LABELS = {
  mn: {
    first_year_depreciation: 'Эхний жилийн элэгдэл (0.15 = 15%)', annual_depreciation: 'Жил бүрийн элэгдэл', residual_floor: 'Үлдэгдэл үнийн доод хязгаар',
    expected_km_per_year: 'Жилийн дундаж гүйлт (км)', mileage_adj_per_1000km: '1000 км тутмын тохируулга', mileage_adj_cap: 'Гүйлтийн тохируулгын дээд хязгаар',
    comp_year_adj: 'Жишигт: 1 жилийн зөрүүний тохируулга', comp_mileage_adj_per_10000km: 'Жишигт: 10,000 км тутмын тохируулга',
    weight_market: 'Зах зээлийн аргын жин', weight_cost: 'Өртгийн аргын жин', labor_rate: 'Ажлын 1 цагийн хөлс (₮)', deduct_repairs: 'Засварын зардлыг үнэлгээнээс хасах',
  },
  en: {
    first_year_depreciation: 'First-year depreciation (0.15 = 15%)', annual_depreciation: 'Annual depreciation', residual_floor: 'Residual value floor',
    expected_km_per_year: 'Expected km per year', mileage_adj_per_1000km: 'Adjustment per 1000 km', mileage_adj_cap: 'Mileage adjustment cap',
    comp_year_adj: 'Comparable: adjustment per year', comp_mileage_adj_per_10000km: 'Comparable: adjustment per 10,000 km',
    weight_market: 'Market approach weight', weight_cost: 'Cost approach weight', labor_rate: 'Labour rate per hour (₮)', deduct_repairs: 'Deduct repair cost from value',
  },
}

export default function Settings() {
  const { t, lang } = useI18n()
  const [val, setVal] = useState(null)
  const [brand, setBrand] = useState({})
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    supabase.from('settings').select('*').then(({ data }) => {
      const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]))
      setVal({ ...DEFAULT_PARAMS, ...(m.valuation || {}) })
      setBrand(m.branding || {})
    })
  }, [])

  async function save() {
    const v = { ...val }
    if ([v.weight_market, v.weight_cost].some(x => x == null || String(x).trim() === '') ||
        !validWeights({weight_market:Number(v.weight_market), weight_cost:Number(v.weight_cost)})) {
      return setMsg({ type: 'error', text: weightMessage(lang) })
    }
    NUM_KEYS.forEach((k) => { v[k] = Number(v[k]) })
    CONDITIONS.forEach((c) => { v.condition_factors[c] = Number(v.condition_factors[c]) })
    const r1 = await supabase.from('settings').upsert({ key: 'valuation', value: v, updated_at: new Date().toISOString() })
    const r2 = await supabase.from('settings').upsert({ key: 'branding', value: brand, updated_at: new Date().toISOString() })
    const e = r1.error || r2.error
    setMsg(e ? { type: 'error', text: e.message } : { type: 'ok', text: t('saved') })
  }

  if (!val) return <div className="page">{t('loading')}</div>
  const L = LABELS[lang]

  return (
    <div className="page">
      <h2>{t('nav_settings')}</h2>
      <Section title={t('set_valuation')}>
        <div className="grid3">
          {NUM_KEYS.map((k) => (
            <Field key={k} label={L[k]}><input type="number" step="any" value={val[k]} onChange={(e) => setVal({ ...val, [k]: e.target.value })} /></Field>
          ))}
          {CONDITIONS.map((c) => (
            <Field key={c} label={`${t('f_condition')}: ${t('c_' + c)}`}>
              <input type="number" step="0.01" value={val.condition_factors[c]} onChange={(e) => setVal({ ...val, condition_factors: { ...val.condition_factors, [c]: e.target.value } })} />
            </Field>
          ))}
          <label className="field check"><input type="checkbox" checked={!!val.deduct_repairs} onChange={(e) => setVal({ ...val, deduct_repairs: e.target.checked })} /> {L.deduct_repairs}</label>
        </div>
        <p className="muted small">{lang === 'mn'
          ? 'Шинэ параметр нь зөвхөн дараа эхлүүлсэн тайланд хэрэглэгдэнэ (хуучин тайлан өөрийн хуулбарыг хадгална).'
          : 'New parameters apply to reports started afterwards (existing reports keep their own snapshot).'}</p>
      </Section>

      <Section title={t('set_branding')}>
        <div className="grid3">
          {['company_name', 'address', 'phone', 'logo_url', 'stamp_url'].map((k) => (
            <Field key={k} label={t(k)}><input value={brand[k] || ''} onChange={(e) => setBrand({ ...brand, [k]: e.target.value })} /></Field>
          ))}
        </div>
      </Section>

      <Section title={t('set_khur')}>
        {lang === 'mn' ? (
          <div className="prose">
            <p>ХУР (Төрийн мэдээлэл солилцооны систем, khur.gov.mn) нь зөвхөн <b>албан ёсоор бүртгүүлсэн хуулийн этгээдэд</b> гэрээгээр эрх олгодог. Эрх авсны дараа:</p>
            <ol>
              <li>Supabase → Edge Functions → Secrets хэсэгт <code>KHUR_ENDPOINT</code>, <code>KHUR_ACCESS_TOKEN</code> (эсвэл сертификат) оруулна.</li>
              <li><code>khur-vehicle</code> функц автоматаар идэвхжиж, "ХУР-аас татах" товч улсын дугаар/VIN-ээр мэдээлэл бөглөнө.</li>
            </ol>
          </div>
        ) : (
          <div className="prose">
            <p>KHUR (Mongolia's state data exchange) grants access only to <b>registered legal entities</b> under an agreement. Once approved, add <code>KHUR_ENDPOINT</code> and <code>KHUR_ACCESS_TOKEN</code> as Edge Function secrets in Supabase and the "Fetch from KHUR" button will fill vehicle data by plate/VIN.</p>
          </div>
        )}
      </Section>

      {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <div className="row gap sticky-actions"><button className="btn primary" onClick={save}>{t('save')}</button></div>
    </div>
  )
}
