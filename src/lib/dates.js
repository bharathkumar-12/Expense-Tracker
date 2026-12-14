/**
 * Calendar dates are plain "YYYY-MM-DD" strings in the user's *local* time.
 * Money apps care about "what day did I spend this", not UTC instants.
 */
const pad = (n) => String(n).padStart(2, '0')

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function fromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const todayISO = () => toISO(new Date())

export function isValidISO(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  return toISO(fromISO(s)) === s // rejects 2026-02-31
}
export const isValidMonth = (k) => typeof k === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(k)

export function addDays(iso, n) {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export const monthKey = (iso) => iso.slice(0, 7)
export const currentMonth = () => monthKey(todayISO())

export function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

/** Add whole months to a date, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsToDate(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  const key = addMonths(`${y}-${pad(m)}`, n)
  return `${key}-${pad(Math.min(d, daysInMonth(key)))}`
}

export function monthLabel(key, { short = false } = {}) {
  return new Intl.DateTimeFormat('en', short ? { month: 'short' } : { month: 'long', year: 'numeric' }).format(fromISO(`${key}-01`))
}

export function dayLabel(iso, today = todayISO()) {
  if (iso === today) return 'Today'
  if (iso === addDays(today, -1)) return 'Yesterday'
  const sameYear = iso.slice(0, 4) === today.slice(0, 4)
  return new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(fromISO(iso))
}

export const monthRange = (key) => ({ from: `${key}-01`, to: `${key}-${pad(daysInMonth(key))}` })

/** "20 Dec" */
export const shortDate = (iso) => new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(fromISO(iso))
