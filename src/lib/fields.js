// Vehicle/owner field definitions shared by the form and the report.
export const OPTIONS = {
  purpose: ['loan', 'insurance', 'sale', 'court', 'customs', 'other'].map((v) => [v, 'p_' + v]),
  fuel_type: ['petrol', 'diesel', 'hybrid', 'electric', 'gas'].map((v) => [v, 'f_' + v]),
  transmission: ['auto', 'manual', 'cvt'].map((v) => [v, 't_' + v]),
  drive_type: ['fwd', 'rwd', 'awd'].map((v) => [v, 'd_' + v]),
  steering: ['left', 'right'].map((v) => [v, 's_' + v]),
  body_type: ['sedan', 'suv', 'hatch', 'wagon', 'minivan', 'pickup', 'truck', 'bus', 'other'].map((v) => [v, 'b_' + v]),
}

export const VEHICLE_FIELDS = [
  ['plate_number', 'text'], ['vin', 'text'], ['chassis_no', 'text'],
  ['make', 'text'], ['model', 'text'], ['trim', 'text'],
  ['body_type', 'select'], ['color', 'text'], ['country_of_origin', 'text'],
  ['manufacture_year', 'number'], ['import_year', 'number'], ['mileage', 'number'],
  ['fuel_type', 'select'], ['engine_cc', 'number'], ['engine_type', 'text'],
  ['engine_no', 'text'], ['transmission', 'select'], ['drive_type', 'select'],
  ['steering', 'select'], ['seats', 'number'], ['doors', 'number'],
  ['certificate_no', 'text'], ['inspection_date', 'date'],
]

export const OWNER_FIELDS = [
  ['purpose', 'select'], ['client_org', 'text'], ['contract_no', 'text'], ['contract_date', 'date'],
  ['owner_name', 'text'], ['owner_register', 'text'], ['owner_phone', 'text'], ['owner_address', 'text'],
]

export function displayValue(t, key, v) {
  if (v === null || v === undefined || v === '') return '—'
  const opts = OPTIONS[key]
  if (opts) { const o = opts.find(([val]) => val === v); return o ? t(o[1]) : v }
  if (key === 'mileage') return Number(v).toLocaleString('en-US') + ' km'
  return String(v)
}
