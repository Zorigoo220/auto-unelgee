# Авто Үнэлгээ — Тээврийн хэрэгслийн үнэлгээний систем

Монгол/Англи хэлтэй, олон эрхтэй, үнэгүй ажилладаг вэб систем.

| Эрх | Юу хийх вэ |
|---|---|
| **Админ** | Хэрэглэгч нэмэх, эрх олгох, үнэлгээний параметр, байгууллагын мэдээлэл тохируулах, бүх зүйлийг засах |
| **Мэдээлэл оруулагч** | Машины мэдээлэл, эзэмшигч/гэрээ, зураг, гэрээ файл оруулж үнэлгээнд илгээх |
| **Үнэлгээчин** | Зах зээлийн жишиг, сэлбэг засварын зардал оруулж тооцоолол хийх, тайлан баталгаажуулах |
| **Харагч** | Зөвхөн харах |

## Боломжууд
- Тайлангийн дугаар `AU-2026-0001` хэлбэртэй, **жил бүр 0001-ээс шинээр** эхэлнэ (өгөгдлийн сангийн түвшинд, давхцахгүй).
- Үнэлгээний арга: өртгийн арга (шинэ үнэ × элэгдэл × гүйлт × техникийн байдал) + зах зээлийн жишиг харьцуулалт (он, гүйлтээр тохируулна) → жигнэсэн дундаж − засварын зардал. Бүх параметрийг **Тохиргоо** хэсгээс засна.
- Статистик: n, дундаж, медиан, стандарт хазайлт, квартил, CV, 95% итгэх завсар, регресс (он/гүйлт).
- График: үнэлгээний бүрдэл, жишиг үнэ (анхны/тохируулсан), үнэ–гүйлтийн тархалт + чиг хандлага, засварын зардлын бүтэц, элэгдлийн муруй; хянах самбарт сарын тайлан, маркаар, төлөв, тархалт.
- Тайланг **Хэвлэх / PDF** товчоор PDF болгоно. Лого, тамганы байр бэлэн (Тохиргоо → URL).
- ХУР холболтын цэг: `supabase/functions/khur-vehicle` (эрх авсны дараа нууц түлхүүр оруулахад л идэвхжинэ).

## Технологи (бүгд үнэгүй)
- React + Vite, Chart.js — GitHub Pages дээр
- Supabase (Postgres, Auth, Storage, Edge Functions) — үнэгүй багц (500MB DB, 1GB файл)

## Хөгжүүлэх
```bash
npm install
npm run dev     # http://localhost:5173
npm test        # тооцооллын unit тест
npm run build
```
`.env` файлд `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` байна (publishable түлхүүр нь нийтэд ил байхаар зохиогдсон, өгөгдлийг RLS хамгаална).

## Анхаарах
- Supabase үнэгүй төсөл 7 хоног огт ашиглагдахгүй бол түр зогсдог — dashboard-аас нэг товчоор сэргээнэ.


## Үнэлгээний нэмэлт багажууд / Evidence tools

- **VIN**: NHTSA vPIC public specification decoder (not Mongolia registration, ownership, accident history, or manufacture-year proof). The app calls it only when the user presses Decode; an Edge Function proxy is optional if browser access fails.
- **Historical market evidence**: searches same make/model finalized reports up to 180 days before valuation date; historical comparisons are labelled ARCHIVE and require human selection. No scraping or fabricated prices.
- **Parts catalog**: admin-managed shared JSON record in the existing RLS-protected settings table (key: parts_catalog). Starts empty; enter verified quotes with source and observed date. Users with existing authorized roles can view. Concurrent edits are checked against updated_at. Catalog imports are not automatically saved to a report.
- **Quality assistant**: deterministic data completeness, duplicate and dispersion checks; not an AI confidence score. Optional OpenAI review sends numeric aggregates only and does not overwrite the estimate.
- **Live market + AI require additional server setup.** GitHub Pages deploys the frontend only. In an authorized Supabase CLI session linked to the existing project, deploy the new function with JWT verification enabled (default): supabase functions deploy estimator-integrations. Do not put secrets in Vite environment variables or GitHub source. Add secrets using the Supabase dashboard or secure CLI environment.
  - OPENAI_API_KEY and OPENAI_MODEL: an authorized API project and available model. Admin-only calls; configure provider usage limits before enabling. The function does not store model responses (store:false); provider data handling and charges still apply.
  - MARKET_DATA_URL and MARKET_DATA_TOKEN: HTTPS endpoint of an authorized Mongolian listing data provider or contracted adapter. POST body: make, model, year, market="MN", currency="MNT", limit. Response: {"listings":[{"make":"Toyota","model":"Prius","year":2015,"mileage":95000,"price":20000000,"currency":"MNT","market":"MN","source":"licensed provider","url":"https://provider.example/listing","observed_at":"2026-12-01"}]}. Example is a schema illustration, not real market data. Reject non-MNT/non-Mongolia, old, invalid or mismatched entries. The provider is not supplied by this repository. No secrets are needed for the local historical lookup, catalog or rule-based checks. 
  - No database migration is needed for the catalog. Keep the existing database and RLS policies. Test with a signed-in test user before production use.
