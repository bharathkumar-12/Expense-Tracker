import { fromISO, isValidISO, toISO } from './dates.js'
import { CATEGORIES, defaultCategory, getCategory, guessCategory, isCategoryOf } from './categories.js'
import { CURRENCIES, MAX_AMOUNT_MINOR, parseAmountText, toMinor } from './money.js'

export const BACKUP_VERSION = 2
export const APP_ID = 'smart-expense-tracker'

export function newId() {
  return globalThis.crypto?.randomUUID?.() || `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Validate one record from untrusted input (backup file, CSV, localStorage). */
export function sanitizeTransaction(raw) {
  if (!raw || typeof raw !== 'object') return null
  const type = raw.type === 'income' ? 'income' : raw.type === 'expense' ? 'expense' : null
  const amount = raw.amount
  if (!type || !Number.isInteger(amount) || amount <= 0 || amount > MAX_AMOUNT_MINOR) return null
  if (!isValidISO(raw.date)) return null
  const category = isCategoryOf(raw.category, type) ? raw.category : defaultCategory(type)
  const note = String(raw.note ?? '').trim().slice(0, 120) || getCategory(category).label
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 64) : newId(),
    type,
    amount,
    category,
    note,
    date: raw.date,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : fromISO(raw.date).getTime(),
  }
}

export function sanitizeLimits(raw) {
  const out = {}
  if (raw && typeof raw === 'object') {
    for (const [id, v] of Object.entries(raw)) {
      if (isCategoryOf(id, 'expense') && Number.isInteger(v) && v > 0 && v <= MAX_AMOUNT_MINOR) out[id] = v
    }
  }
  return out
}

export const buildBackup = ({ transactions, limits, currency }) => ({
  app: APP_ID,
  version: BACKUP_VERSION,
  exportedAt: new Date().toISOString(),
  currency,
  limits,
  transactions,
})

export function parseBackup(text) {
  let json
  try {
    json = JSON.parse(text)
  } catch {
    return { error: 'That file is not valid JSON.' }
  }
  if (!json || json.app !== APP_ID || !Array.isArray(json.transactions)) return { error: 'This does not look like a backup from this app.' }
  const transactions = json.transactions.map(sanitizeTransaction)
  return {
    transactions: transactions.filter(Boolean),
    skipped: transactions.filter((t) => !t).length,
    limits: sanitizeLimits(json.limits),
    currency: CURRENCIES[json.currency] ? json.currency : null,
  }
}

// ---------- CSV ----------

/** Neutralise spreadsheet formula injection in text cells. */
function cell(value) {
  let s = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const CSV_HEADERS = ['Date', 'Type', 'Category', 'Note', 'Amount']

export function transactionsToCsv(tx) {
  const rows = tx.map((t) => [t.date, t.type, getCategory(t.category).label, t.note, (t.amount / 100).toFixed(2)])
  return [CSV_HEADERS, ...rows].map((r) => r.map(cell).join(',')).join('\n')
}

/** Small RFC 4180 parser: quoted cells, escaped quotes, CRLF, BOM. */
export function parseCsv(text) {
  const rows = []
  let row = []
  let cur = ''
  let quoted = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cur); cur = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cur); cur = ''
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
    } else cur += ch
  }
  row.push(cur)
  if (row.some((c) => c.trim() !== '')) rows.push(row)
  return rows
}

function csvDate(s) {
  const t = s.trim()
  if (isValidISO(t)) return t
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/) // day first
  if (m) {
    const iso = toISO(new Date(+m[3], +m[2] - 1, +m[1]))
    return isValidISO(iso) && Number(iso.slice(5, 7)) === +m[2] ? iso : null
  }
  return null
}

const categoryFromText = (text, type) => {
  const t = text.trim().toLowerCase()
  const hit = CATEGORIES.find((c) => (c.id === t || c.label.toLowerCase() === t) && isCategoryOf(c.id, type))
  return hit ? hit.id : null
}

/** Import transactions from a CSV with Date, Type, Category, Note, Amount columns. */
export function importCsv(text) {
  const rows = parseCsv(text)
  if (rows.length < 2) return { error: 'The file has no data rows.' }
  const head = rows[0].map((h) => h.trim().toLowerCase())
  const col = (name) => head.indexOf(name)
  const [iDate, iAmount] = [col('date'), col('amount')]
  if (iDate < 0 || iAmount < 0) return { error: 'Expected at least Date and Amount columns.' }
  const [iType, iCat, iNote] = [col('type'), col('category'), col('note')]

  const transactions = []
  const skipped = []
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2
    const date = csvDate(r[iDate] || '')
    const rawAmount = (r[iAmount] || '').trim()
    const negative = rawAmount.startsWith('-') || rawAmount.startsWith('−')
    const value = parseAmountText(rawAmount.replace(/^[-−+]/, ''))
    if (!date) return skipped.push({ line, reason: 'Invalid date' })
    if (value == null || value <= 0) return skipped.push({ line, reason: 'Invalid amount' })
    const typeText = iType >= 0 ? (r[iType] || '').trim().toLowerCase() : ''
    const type = typeText === 'income' ? 'income' : typeText === 'expense' ? 'expense' : negative ? 'expense' : iType >= 0 ? null : 'expense'
    if (!type) return skipped.push({ line, reason: 'Type must be income or expense' })
    const note = iNote >= 0 ? (r[iNote] || '').trim() : ''
    const category = (iCat >= 0 && categoryFromText(r[iCat] || '', type)) || guessCategory(note, type) || defaultCategory(type)
    const tx = sanitizeTransaction({ type, amount: toMinor(value), category, note, date })
    if (tx) transactions.push(tx)
    else skipped.push({ line, reason: 'Invalid row' })
  })
  return { transactions, skipped }
}
