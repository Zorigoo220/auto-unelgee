// Pure utilities shared by the estimate workspace and CSV exports.
export function normalizeVin(value) {
  return String(value ?? '').trim().toUpperCase().replace(/\s/g, '')
}
export function isStandardVin(value) {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(normalizeVin(value))
}
export function nonNegative(value) {
  return value !== '' && value != null && Number.isFinite(Number(value)) && Number(value) >= 0
}
export function csvText(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    let s = String(value ?? '')
    // Protect spreadsheet users against formula injection.
    if (typeof value !== 'number' && /^[\s]*[=+@-]/.test(s)) s = "'" + s
    return '"' + s.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}
export function downloadCsv(filename, rows) {
  const url = URL.createObjectURL(new Blob([csvText(rows)], {type:'text/csv;charset=utf-8'}))
  const a = document.createElement('a')
  a.href = url
  a.download = String(filename).replace(/[^a-zA-Z0-9_-]/g, '_') + '.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
