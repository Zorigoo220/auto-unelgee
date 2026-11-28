import { createContext, useContext, useState, useCallback } from 'react'

const dict = {
  mn: {
    app_name: 'Авто Үнэлгээ', app_tagline: 'Тээврийн хэрэгслийн үнэлгээний систем',
    login: 'Нэвтрэх', logout: 'Гарах', email: 'И-мэйл / нэвтрэх нэр', password: 'Нууц үг',
    login_error: 'Нэвтрэх нэр эсвэл нууц үг буруу байна',
    pending_title: 'Эрх олгогдоогүй байна', pending_text: 'Таны бүртгэлд админ эрх олгох хүртэл хүлээнэ үү.',
    nav_dashboard: 'Хянах самбар', nav_cases: 'Хэргүүд', nav_new_case: 'Шинэ хэрэг', nav_reports: 'Тайлангууд',
    nav_users: 'Хэрэглэгчид', nav_settings: 'Тохиргоо', nav_account: 'Миний бүртгэл',
    role_admin: 'Админ', role_uploader: 'Мэдээлэл оруулагч', role_appraiser: 'Үнэлгээчин', role_viewer: 'Харагч', role_pending: 'Хүлээгдэж буй',
    save: 'Хадгалах', saved: 'Хадгалагдлаа', cancel: 'Болих', delete: 'Устгах', edit: 'Засах', add: 'Нэмэх', back: 'Буцах',
    search: 'Хайх...', loading: 'Ачаалж байна...', none: 'Мэдээлэл алга', confirm_delete: 'Устгахдаа итгэлтэй байна уу?',
    actions: 'Үйлдэл', all: 'Бүгд', yes: 'Тийм', no: 'Үгүй', total: 'Нийт',
    // statuses
    st_draft: 'Ноорог', st_submitted: 'Илгээсэн', st_in_review: 'Үнэлж байна', st_completed: 'Дууссан', st_rejected: 'Буцаасан', st_final: 'Баталгаажсан',
    status: 'Төлөв', created: 'Үүсгэсэн', submit_case: 'Үнэлгээнд илгээх', reject: 'Буцаах',
    // case sections
    sec_vehicle: 'Тээврийн хэрэгслийн мэдээлэл', sec_owner: 'Эзэмшигч ба гэрээ', sec_photos: 'Зураг', sec_contract: 'Гэрээ ба баримт бичиг', sec_notes: 'Тэмдэглэл',
    purpose: 'Үнэлгээний зорилго', p_loan: 'Зээлийн барьцаа', p_insurance: 'Даатгал', p_sale: 'Худалдах/худалдан авах', p_court: 'Шүүх/маргаан', p_customs: 'Гааль', p_other: 'Бусад',
    owner_name: 'Эзэмшигчийн нэр', owner_register: 'Регистрийн дугаар', owner_phone: 'Утас', owner_address: 'Хаяг',
    contract_no: 'Гэрээний дугаар', contract_date: 'Гэрээний огноо', client_org: 'Захиалагч байгууллага',
    plate_number: 'Улсын дугаар', vin: 'VIN / арлын дугаар', chassis_no: 'Явах эд ангийн дугаар',
    make: 'Үйлдвэрлэгч (марк)', model: 'Загвар', trim: 'Хувилбар/комплект', body_type: 'Биеийн төрөл', color: 'Өнгө',
    manufacture_year: 'Үйлдвэрлэсэн он', import_year: 'Орж ирсэн он', mileage: 'Гүйлт (км)',
    fuel_type: 'Шатахуун', engine_cc: 'Хөдөлгүүрийн багтаамж (cc)', engine_type: 'Хөдөлгүүрийн төрөл', engine_no: 'Хөдөлгүүрийн дугаар',
    transmission: 'Хурдны хайрцаг', drive_type: 'Хөтлөгч', steering: 'Жолооны байрлал', seats: 'Суудал', doors: 'Хаалга',
    country_of_origin: 'Үйлдвэрлэсэн улс', certificate_no: 'Гэрчилгээний дугаар', inspection_date: 'Оношилгоо хийсэн огноо', notes: 'Тэмдэглэл',
    f_petrol: 'Бензин', f_diesel: 'Дизель', f_hybrid: 'Хайбрид', f_electric: 'Цахилгаан', f_gas: 'Газ',
    t_auto: 'Автомат', t_manual: 'Механик', t_cvt: 'CVT',
    d_fwd: 'Урд хөтлөгч', d_rwd: 'Хойд хөтлөгч', d_awd: 'Бүх дугуй (4WD/AWD)',
    s_left: 'Зүүн', s_right: 'Баруун',
    b_sedan: 'Седан', b_suv: 'Жийп/SUV', b_hatch: 'Хэтчбэк', b_wagon: 'Универсал', b_minivan: 'Микро/минивэн', b_pickup: 'Пикап', b_truck: 'Ачааны', b_bus: 'Автобус', b_other: 'Бусад',
    khur_fetch: 'ХУР-аас татах', khur_fetching: 'ХУР-аас татаж байна...', khur_not_configured: 'ХУР холболт хараахан тохируулагдаагүй байна. Админ тохиргооноос харна уу.', khur_ok: 'ХУР-аас мэдээлэл татлаа',
    upload_photos: 'Зураг оруулах', upload_files: 'Файл оруулах', drop_hint: 'Файлаа энд чирж оруулах эсвэл дарж сонгоно уу', uploading: 'Байршуулж байна...',
    // appraisal
    start_appraisal: 'Үнэлгээ эхлүүлэх', open_report: 'Тайлан нээх', report: 'Тайлан', report_no: 'Тайлангийн дугаар',
    valuation_date: 'Үнэлгээний огноо', new_price: 'Шинэ үеийн / суурь үнэ (₮)', condition_grade: 'Техникийн байдал',
    c_excellent: 'Маш сайн', c_good: 'Сайн', c_fair: 'Дунд', c_poor: 'Муу', c_bad: 'Маш муу',
    comparables: 'Зах зээлийн жишиг (харьцуулалт)', comp_desc: 'Тайлбар', comp_year: 'Он', comp_mileage: 'Гүйлт', comp_price: 'Үнэ (₮)', comp_source: 'Эх сурвалж', comp_adjusted: 'Тохируулсан үнэ',
    repairs: 'Сэлбэг, засварын зардлын тооцоо', r_category: 'Ангилал', r_name: 'Сэлбэг / ажил', r_qty: 'Тоо', r_unit: 'Нэгж үнэ (₮)', r_hours: 'Ажлын цаг', r_total: 'Дүн (₮)',
    cat_part: 'Сэлбэг', cat_labor: 'Ажил', cat_paint: 'Будаг', cat_other: 'Бусад',
    parts_total: 'Сэлбэгийн дүн', labor_total: 'Ажлын хөлс', repair_total: 'Засварын нийт зардал',
    cost_value: 'Өртгийн аргаар', market_value: 'Зах зээлийн аргаар', weighted_value: 'Жигнэсэн үнэ', final_value: 'Эцсийн үнэлгээ',
    factors: 'Итгэлцүүрүүд', f_depr: 'Элэгдлийн итгэлцүүр', f_mileage: 'Гүйлтийн итгэлцүүр', f_condition: 'Байдлын итгэлцүүр', age: 'Нас (жил)',
    conclusion: 'Дүгнэлт', finalize: 'Баталгаажуулах', finalize_confirm: 'Баталгаажуулсны дараа зөвхөн админ засна. Үргэлжлүүлэх үү?',
    print: 'Хэвлэх / PDF', recalc: 'Дахин тооцоолох',
    // stats
    stats: 'Статистик шинжилгээ', n: 'Тоо (n)', mean: 'Дундаж', median: 'Медиан', std: 'Стандарт хазайлт', min: 'Хамгийн бага', max: 'Хамгийн их',
    cv: 'Хэлбэлзлийн коэф. (CV)', ci95: '95% итгэх завсар', q1q3: 'Квартил (Q1–Q3)', r2: 'Детерминацийн коэф. (R²)', slope_year: 'Нэг жилийн үнийн өөрчлөлт', slope_km: '10,000 км тутмын өөрчлөлт',
    ch_comps: 'Жишиг үнэ: анхны ба тохируулсан', ch_scatter: 'Үнэ ба гүйлтийн хамаарал', ch_repairs: 'Засварын зардлын бүтэц', ch_depr: 'Элэгдлийн муруй', ch_compose: 'Үнэлгээний бүрдэл',
    original_price: 'Анхны үнэ', trend: 'Чиг хандлага', subject: 'Үнэлж буй машин', value: 'Үнэ',
    // dashboard
    kpi_cases: 'Нийт хэрэг', kpi_reports_year: 'Энэ жилийн тайлан', kpi_avg_value: 'Дундаж үнэлгээ', kpi_avg_repair: 'Дундаж засварын зардал',
    ch_monthly: 'Сар бүрийн тайлан', ch_by_make: 'Маркаар дундаж үнэлгээ', ch_status: 'Хэргийн төлөв', ch_hist: 'Үнэлгээний тархалт',
    // users/settings
    full_name: 'Овог нэр', role: 'Эрх', active: 'Идэвхтэй', add_user: 'Хэрэглэгч нэмэх', reset_password: 'Нууц үг солих', new_password: 'Шинэ нууц үг',
    change_password: 'Нууц үг солих', password_changed: 'Нууц үг солигдлоо', min8: 'Хамгийн багадаа 8 тэмдэгт',
    set_valuation: 'Үнэлгээний аргачлалын параметрүүд', set_branding: 'Байгууллагын мэдээлэл (лого, тамга — дараа нэмэгдэнэ)', set_khur: 'ХУР холболт',
    company_name: 'Байгууллагын нэр', logo_url: 'Логоны URL', stamp_url: 'Тамганы URL', address: 'Хаяг', phone: 'Утас',
    appraiser: 'Үнэлгээчин', prepared_by: 'Үнэлгээ хийсэн', signature: 'Гарын үсэг',
    print_header: 'ТЭЭВРИЙН ХЭРЭГСЛИЙН ҮНЭЛГЭЭНИЙ ТАЙЛАН',
    disclaimer: 'Энэхүү үнэлгээ нь заасан огноо, зорилгод хүчинтэй бөгөөд зах зээлийн нөхцөл өөрчлөгдвөл шинэчлэх шаардлагатай.',
  },
  en: {
    app_name: 'Auto Appraisal', app_tagline: 'Vehicle valuation system',
    login: 'Sign in', logout: 'Sign out', email: 'Email / username', password: 'Password',
    login_error: 'Invalid username or password',
    pending_title: 'Access not granted yet', pending_text: 'Please wait until an administrator assigns you a role.',
    nav_dashboard: 'Dashboard', nav_cases: 'Cases', nav_new_case: 'New case', nav_reports: 'Reports',
    nav_users: 'Users', nav_settings: 'Settings', nav_account: 'My account',
    role_admin: 'Admin', role_uploader: 'Data entry', role_appraiser: 'Appraiser', role_viewer: 'Viewer', role_pending: 'Pending',
    save: 'Save', saved: 'Saved', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', add: 'Add', back: 'Back',
    search: 'Search...', loading: 'Loading...', none: 'No data', confirm_delete: 'Are you sure you want to delete?',
    actions: 'Actions', all: 'All', yes: 'Yes', no: 'No', total: 'Total',
    st_draft: 'Draft', st_submitted: 'Submitted', st_in_review: 'In review', st_completed: 'Completed', st_rejected: 'Returned', st_final: 'Final',
    status: 'Status', created: 'Created', submit_case: 'Submit for appraisal', reject: 'Return',
    sec_vehicle: 'Vehicle details', sec_owner: 'Owner & contract', sec_photos: 'Photos', sec_contract: 'Contract & documents', sec_notes: 'Notes',
    purpose: 'Purpose of valuation', p_loan: 'Loan collateral', p_insurance: 'Insurance', p_sale: 'Sale / purchase', p_court: 'Court / dispute', p_customs: 'Customs', p_other: 'Other',
    owner_name: 'Owner name', owner_register: 'Registration no.', owner_phone: 'Phone', owner_address: 'Address',
    contract_no: 'Contract no.', contract_date: 'Contract date', client_org: 'Client organisation',
    plate_number: 'Plate number', vin: 'VIN', chassis_no: 'Chassis no.',
    make: 'Make', model: 'Model', trim: 'Trim', body_type: 'Body type', color: 'Colour',
    manufacture_year: 'Year of manufacture', import_year: 'Year imported', mileage: 'Mileage (km)',
    fuel_type: 'Fuel', engine_cc: 'Engine size (cc)', engine_type: 'Engine type', engine_no: 'Engine no.',
    transmission: 'Transmission', drive_type: 'Drive', steering: 'Steering side', seats: 'Seats', doors: 'Doors',
    country_of_origin: 'Country of origin', certificate_no: 'Certificate no.', inspection_date: 'Inspection date', notes: 'Notes',
    f_petrol: 'Petrol', f_diesel: 'Diesel', f_hybrid: 'Hybrid', f_electric: 'Electric', f_gas: 'LPG',
    t_auto: 'Automatic', t_manual: 'Manual', t_cvt: 'CVT',
    d_fwd: 'FWD', d_rwd: 'RWD', d_awd: '4WD / AWD',
    s_left: 'Left', s_right: 'Right',
    b_sedan: 'Sedan', b_suv: 'SUV', b_hatch: 'Hatchback', b_wagon: 'Wagon', b_minivan: 'Minivan', b_pickup: 'Pickup', b_truck: 'Truck', b_bus: 'Bus', b_other: 'Other',
    khur_fetch: 'Fetch from KHUR', khur_fetching: 'Fetching from KHUR...', khur_not_configured: 'KHUR integration is not configured yet. See admin settings.', khur_ok: 'Data loaded from KHUR',
    upload_photos: 'Upload photos', upload_files: 'Upload files', drop_hint: 'Drop files here or click to choose', uploading: 'Uploading...',
    start_appraisal: 'Start appraisal', open_report: 'Open report', report: 'Report', report_no: 'Report no.',
    valuation_date: 'Valuation date', new_price: 'New / base price (₮)', condition_grade: 'Condition',
    c_excellent: 'Excellent', c_good: 'Good', c_fair: 'Fair', c_poor: 'Poor', c_bad: 'Very poor',
    comparables: 'Market comparables', comp_desc: 'Description', comp_year: 'Year', comp_mileage: 'Mileage', comp_price: 'Price (₮)', comp_source: 'Source', comp_adjusted: 'Adjusted price',
    repairs: 'Parts & repair cost estimate', r_category: 'Category', r_name: 'Part / work', r_qty: 'Qty', r_unit: 'Unit price (₮)', r_hours: 'Labour hrs', r_total: 'Amount (₮)',
    cat_part: 'Part', cat_labor: 'Labour', cat_paint: 'Paint', cat_other: 'Other',
    parts_total: 'Parts', labor_total: 'Labour', repair_total: 'Total repair cost',
    cost_value: 'Cost approach', market_value: 'Market approach', weighted_value: 'Weighted value', final_value: 'Final value',
    factors: 'Factors', f_depr: 'Depreciation factor', f_mileage: 'Mileage factor', f_condition: 'Condition factor', age: 'Age (years)',
    conclusion: 'Conclusion', finalize: 'Finalize', finalize_confirm: 'After finalizing only an admin can edit. Continue?',
    print: 'Print / PDF', recalc: 'Recalculate',
    stats: 'Statistical analysis', n: 'Count (n)', mean: 'Mean', median: 'Median', std: 'Std. deviation', min: 'Minimum', max: 'Maximum',
    cv: 'Coeff. of variation', ci95: '95% confidence interval', q1q3: 'Quartiles (Q1–Q3)', r2: 'R²', slope_year: 'Price change per year', slope_km: 'Change per 10,000 km',
    ch_comps: 'Comparables: original vs adjusted', ch_scatter: 'Price vs mileage', ch_repairs: 'Repair cost breakdown', ch_depr: 'Depreciation curve', ch_compose: 'Valuation build-up',
    original_price: 'Original price', trend: 'Trend', subject: 'Subject vehicle', value: 'Value',
    kpi_cases: 'Total cases', kpi_reports_year: 'Reports this year', kpi_avg_value: 'Average value', kpi_avg_repair: 'Average repair cost',
    ch_monthly: 'Reports per month', ch_by_make: 'Average value by make', ch_status: 'Case status', ch_hist: 'Value distribution',
    full_name: 'Full name', role: 'Role', active: 'Active', add_user: 'Add user', reset_password: 'Reset password', new_password: 'New password',
    change_password: 'Change password', password_changed: 'Password changed', min8: 'At least 8 characters',
    set_valuation: 'Valuation method parameters', set_branding: 'Organisation details (logo & stamp — coming later)', set_khur: 'KHUR integration',
    company_name: 'Company name', logo_url: 'Logo URL', stamp_url: 'Stamp URL', address: 'Address', phone: 'Phone',
    appraiser: 'Appraiser', prepared_by: 'Prepared by', signature: 'Signature',
    print_header: 'VEHICLE VALUATION REPORT',
    disclaimer: 'This valuation is valid for the stated date and purpose and should be updated if market conditions change.',
  },
}

const I18nCtx = createContext(null)

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try { return localStorage.getItem('lang') || 'mn' } catch { return 'mn' }
  })
  const setLang = (l) => { setLangState(l); try { localStorage.setItem('lang', l) } catch { /* ignore */ } }
  const t = useCallback((k) => dict[lang][k] ?? dict.mn[k] ?? k, [lang])
  return <I18nCtx.Provider value={{ lang, setLang, t }}>{children}</I18nCtx.Provider>
}

export const useI18n = () => useContext(I18nCtx)

export const fmtMoney = (v) => (v == null || isNaN(v) ? '—' : Math.round(Number(v)).toLocaleString('en-US') + ' ₮')
export const fmtNum = (v, d = 0) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }))
export const fmtPct = (v, d = 1) => (v == null || isNaN(v) ? '—' : (Number(v) * 100).toFixed(d) + '%')
export const fmtDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '—')
