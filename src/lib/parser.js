import { addDays, fromISO, isValidISO, toISO, todayISO } from './dates.js'
import { MAX_AMOUNT_MINOR, parseAmountText, toMinor } from './money.js'
import { defaultCategory, getCategory, guessCategory } from './categories.js'

/**
 * Quick entry: turn "coffee 180 yesterday" or "salary 85k 1 dec" into a draft
 * transaction. Deterministic and offline. Anything it is unsure about is reported
 * so the form can show it for the user to confirm.
 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?'

const INCOME_WORDS = /\b(salary|paycheck|payroll|income|received|credited|refund|reimbursement|dividend|interest|bonus|cashback|freelance|invoice|stipend|got paid|earned|sold)\b/i
const FILLER = /\b(spent|paid|pay|for|on|at|to|from|of|the|a|an|income|expense|received|credited|debited|rs|inr|usd)\b/gi

function mkDate(y, m, d) {
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return isValidISO(iso) ? iso : null
}

/** Year-less dates that land in the future mean "last year". */
function resolveYearless(m, d, today) {
  const thisYear = Number(today.slice(0, 4))
  const iso = mkDate(thisYear, m, d)
  if (!iso) return null
  return iso > today ? mkDate(thisYear - 1, m, d) : iso
}

function lastWeekday(target, today, strictlyBefore) {
  const d = fromISO(today)
  let back = (d.getDay() - target + 7) % 7
  if (back === 0 && strictlyBefore) back = 7
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back))
}

/** Find a date phrase; returns { date, text } with the phrase removed, or { date: null }. */
export function extractDate(input, today = todayISO()) {
  const take = (re, build) => {
    const m = input.match(re)
    if (!m) return null
    const date = build(m)
    return date ? { date, text: input.replace(m[0], ' ') } : null
  }
  const monthNo = (s) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1

  return (
    take(/\b(\d{4})-(\d{2})-(\d{2})\b/, (m) => mkDate(+m[1], +m[2], +m[3])) ||
    take(/\b(today)\b/i, () => today) ||
    take(/\b(yesterday|yday)\b/i, () => addDays(today, -1)) ||
    take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}(?:\\s+(\\d{4}))?\\b`, 'i'), (m) =>
      m[3] ? mkDate(+m[3], monthNo(m[2]), +m[1]) : resolveYearless(monthNo(m[2]), +m[1], today),
    ) ||
    take(new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'i'), (m) =>
      m[3] ? mkDate(+m[3], monthNo(m[1]), +m[2]) : resolveYearless(monthNo(m[1]), +m[2], today),
    ) ||
    take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => {
      const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null
      return y ? mkDate(y, +m[2], +m[1]) : resolveYearless(+m[2], +m[1], today) // day first
    }) ||
    take(new RegExp(`\\b(last|on)\\s+(${WEEKDAYS.map((w) => w.slice(0, 3)).join('|')})[a-z]*\\b`, 'i'), (m) =>
      lastWeekday(WEEKDAYS.findIndex((w) => w.startsWith(m[2].toLowerCase())), today, m[1].toLowerCase() === 'last'),
    ) ||
    take(new RegExp(`\\b(${WEEKDAYS.join('|')})\\b`, 'i'), (m) => lastWeekday(WEEKDAYS.indexOf(m[1].toLowerCase()), today, false)) || { date: null, text: input }
  )
}

const AMOUNT_RE = /(?:(₹|rs\.?|inr|usd|\$|€|£)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|cr|crores?)?(?![\w.])/gi

/** First money-looking number, preferring one written with a currency symbol. */
export function extractAmount(input) {
  const hits = [...input.matchAll(AMOUNT_RE)]
  const pick = hits.find((h) => h[1]) || hits[0]
  if (!pick) return { amount: null, text: input }
  const amount = parseAmountText(`${pick[2]}${pick[3] || ''}`)
  return { amount, text: input.replace(pick[0], ' ') }
}

const titleCase = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

export function parseQuickEntry(raw, { today = todayISO() } = {}) {
  const input = String(raw || '').trim()
  if (!input) return { empty: true, issues: [] }

  const explicitIncome = /^\s*\+/.test(input)
  const { date, text: afterDate } = extractDate(input, today)
  const { amount, text: afterAmount } = extractAmount(afterDate)
  const type = explicitIncome || INCOME_WORDS.test(input) ? 'income' : 'expense'

  const note = afterAmount
    .replace(/^\s*\+/, ' ')
    .replace(FILLER, ' ')
    .replace(/[₹$€£]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.\-–—:]+|[\s,.\-–—:]+$/g, '')

  const guess = guessCategory(note || input, type)
  const category = guess || defaultCategory(type)
  const amountMinor = amount == null ? null : toMinor(amount)

  const issues = []
  if (amountMinor == null) issues.push('No amount found')
  else if (amountMinor <= 0) issues.push('Amount must be more than zero')
  else if (amountMinor > MAX_AMOUNT_MINOR) issues.push('Amount looks too large')
  if (date && date > today) issues.push('Date is in the future')

  return {
    empty: false,
    type,
    amountMinor,
    category,
    categoryGuessed: !!guess,
    date: date || today,
    dateFound: !!date,
    note: titleCase(note) || getCategory(category).label,
    issues,
  }
}
