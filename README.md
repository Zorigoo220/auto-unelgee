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


## Үнэгүй горим / Free-mode evidence tools

- NHTSA vPIC public VIN decoder: vehicle specifications only, not Mongolian registration, ownership, or accident history. Direct browser request; optional free VIN proxy can be deployed to Supabase if browser access fails. If both fail, use the official NHTSA decoder.
- Historical market evidence searches same make/model finalized reports from the preceding 180 days, with duplicate and source checks. This is not live pricing.
- Market bank: admin-managed verified MNT asking prices / quotes, with observed date and source; CSV template and import (UTF-8, maximum 500 rows per import). Appraisers select matching records from the preceding 90 days of the report valuation date. No third-party listing scraping or paid data provider. Starts empty; organization supplies its own evidence.
- Parts catalog: admin-managed verified MNT prices, source and date. Both banks use the existing RLS-protected settings table (keys: market_bank and parts_catalog). No new database migration. Each bank is capped at 2000 records; version check prevents overwriting concurrent edits. No real prices are preloaded.
- Quality assistant and draft conclusion: local deterministic calculation summary and evidence checks. No AI model or metered API, no personal data sent to an AI service. Not a certified report; professional verification required.
- Paid OpenAI and market provider calls have been removed from the frontend and the optional integration function source. No API keys or payment setup required for the local tools. Existing GitHub Pages and Supabase free-plan limits still apply; check account usage periodically. The optional VIN proxy requires authorized deployment in the existing Supabase project; GitHub Pages deploys the frontend only. If a previously deployed integration function contained paid routes, redeploy the VIN-only function or disable that old function in the Supabase dashboard.


## Studio appearance (free, local rendering)
Obsidian, Titanium and Crystal themes, compact workspace navigation, and optional procedural WebGL material animation on login and dashboard. Motion can be disabled on the current device; OS reduced-motion is respected. The 3D vehicle studio is a generic procedural fastback model with orbit, zoom and panel selection, not a manufacturer/VIN-specific model. Appraisers may add the selected panel name to a repair estimate; prices and actual damage remain manual. All rendering is local; no third-party model assets or paid APIs. A4 reports retain the existing white print styling. Unsupported WebGL devices show a fallback and the panel list remains usable. 


Studio 3.1 replaces the reference vehicle ray-march with an original curved mesh fastback and real surface normals, multi-spoke wheels, glazing, LED lighting, panel picking and interpolated camera presets. The generic model is not an OEM or VIN-specific digital twin. The sidebar has an icon rail, searchable groups, animated active marker, and an overlay mobile drawer; these changes require no new data services.\n
Studio 3.2 updates the dashboard itself: the previous abstract sculpture on the signed-in home screen is replaced by the actual interactive generic vehicle mesh, with compact quick links, visible release number and a mobile bottom navigation bar. Empty analytics do not draw misleading empty charts. All data-entry screens retain their existing controls and database.
