import { addDays, addMonths, daysInMonth, monthKey, monthLabel, monthRange } from './dates.js'
import { EXPENSE_CATEGORIES, getCategory } from './categories.js'

/** Newest first; ties broken by creation time so "just added" rises to the top. */
export const sortTransactions = (tx) =>
  [...tx].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))

export const inMonth = (tx, key) => tx.filter((t) => t.date.startsWith(key))

export function monthTotals(tx, key) {
  let income = 0
  let expense = 0
  let count = 0
  for (const t of tx) {
    if (!t.date.startsWith(key)) continue
    count++
    if (t.type === 'income') income += t.amount
    else expense += t.amount
  }
  const net = income - expense
  return { income, expense, net, count, savingsRate: income > 0 ? net / income : null }
}

/** Expense by category for a month, biggest first, with share of total. */
export function categoryTotals(tx, key) {
  const sums = new Map()
  let total = 0
  for (const t of tx) {
    if (t.type !== 'expense' || !t.date.startsWith(key)) continue
    sums.set(t.category, (sums.get(t.category) || 0) + t.amount)
    total += t.amount
  }
  return [...sums.entries()]
    .map(([category, amount]) => ({ category, amount, share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount)
}

/** Income vs expense for the `n` months ending at `endKey`. */
export function monthlySeries(tx, endKey, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const key = addMonths(endKey, i - (n - 1))
    const { income, expense } = monthTotals(tx, key)
    return { key, label: monthLabel(key, { short: true }), income, expense }
  })
}

/** Below this day of the month there is too little to say how the month will end. */
export const MIN_PROJECT_DAY = 7

function spendIn(tx, month, category, throughDay = 31) {
  let sum = 0
  for (const t of tx) {
    if (t.type !== 'expense' || !t.date.startsWith(month)) continue
    if (category && t.category !== category) continue
    if (Number(t.date.slice(8)) <= throughDay) sum += t.amount
  }
  return sum
}

/** How the previous months (up to three that had spending) looked by `day`. */
function usualPattern(tx, key, day, category) {
  let done = 0
  let all = 0
  let months = 0
  for (let i = 1; i <= 3; i++) {
    const m = addMonths(key, -i)
    const total = spendIn(tx, m, category)
    if (total <= 0) continue
    done += spendIn(tx, m, category, Math.min(day, daysInMonth(m)))
    all += total
    months++
  }
  return { months, fraction: all ? done / all : 0, usual: months >= 2 ? Math.round(done / months / 100) * 100 : null }
}

/**
 * Where a month's spending will end up. A straight line through "spent so far" is
 * wrong for rent and bills, which land on one day, so for the month in progress this
 * scales by how much of a typical month (or category) was normally spent by today.
 * With under two months of history it falls back to the straight line. Returns null
 * in the first week, when any projection would be a guess. Past months return the
 * actual total.
 */
export function projectSpend(tx, key, today, category = null) {
  const spent = spendIn(tx, key, category)
  if (monthKey(today) !== key) return spent
  const elapsed = Number(today.slice(8))
  const total = daysInMonth(key)
  if (elapsed >= total) return spent
  if (elapsed < MIN_PROJECT_DAY) return null
  const { months, fraction } = usualPattern(tx, key, elapsed, category)
  const raw = months >= 2 && fraction >= 0.15 ? spent / fraction : (spent / elapsed) * total
  return Math.max(spent, Math.round(raw / 100) * 100)
}

/** Cumulative spend by day of month, plus the projected month-end total (see projectSpend). */
export function spendingPace(tx, key, today) {
  const total = daysInMonth(key)
  const isCurrent = monthKey(today) === key
  const isFuture = key > monthKey(today)
  const elapsed = isCurrent ? Number(today.slice(8)) : isFuture ? 0 : total
  const perDay = new Array(total).fill(0)
  for (const t of tx) {
    if (t.type === 'expense' && t.date.startsWith(key)) perDay[Number(t.date.slice(8)) - 1] += t.amount
  }
  let run = 0
  const days = perDay.slice(0, elapsed).map((amount, i) => ({ day: i + 1, cumulative: (run += amount) }))
  return { days, totalDays: total, elapsed, spent: run, projected: projectSpend(tx, key, today), isCurrent }
}

/** Per-category budget state for a month. */
export function budgetStatus({ limits, tx, key, today }) {
  const spentBy = Object.fromEntries(categoryTotals(tx, key).map((c) => [c.category, c.amount]))
  const isCurrent = monthKey(today) === key
  const elapsed = isCurrent ? Number(today.slice(8)) : 0

  const rows = EXPENSE_CATEGORIES.filter((c) => limits[c.id] > 0).map((c) => {
    const limit = limits[c.id]
    const spent = spentBy[c.id] || 0
    const projected = projectSpend(tx, key, today, c.id)
    const usual = isCurrent && elapsed > 0 ? usualPattern(tx, key, elapsed, c.id).usual : null
    const pct = spent / limit
    let status = 'ok'
    if (pct >= 1) status = 'over'
    else if (pct >= 0.8 || (projected != null && projected > limit)) status = 'warn'
    return { category: c.id, limit, spent, remaining: limit - spent, pct, projected, usual, status }
  })
  const limit = rows.reduce((s, r) => s + r.limit, 0)
  const spent = rows.reduce((s, r) => s + r.spent, 0)
  return {
    rows: rows.sort((a, b) => b.pct - a.pct),
    limit,
    spent,
    remaining: limit - spent,
    pct: limit ? spent / limit : 0,
    unbudgeted: Object.entries(spentBy).filter(([id]) => !(limits[id] > 0)).reduce((s, [, v]) => s + v, 0),
  }
}

/** Search/filter helper for the transactions page. */
export function filterTransactions(tx, { type = 'all', category = 'all', q = '', month = null, from = '', to = '' } = {}) {
  const needle = q.trim().toLowerCase()
  const range = month ? monthRange(month) : { from, to }
  return tx.filter((t) => {
    if (type !== 'all' && t.type !== type) return false
    if (category !== 'all' && t.category !== category) return false
    if (range.from && t.date < range.from) return false
    if (range.to && t.date > range.to) return false
    if (needle && !`${t.note} ${getCategory(t.category).label}`.toLowerCase().includes(needle)) return false
    return true
  })
}

export function groupByDay(tx) {
  const groups = []
  for (const t of tx) {
    const last = groups[groups.length - 1]
    if (last && last.date === t.date) last.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }
  return groups.map((g) => ({ ...g, net: g.items.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0) }))
}

export const lastNDaysStart = (today, n) => addDays(today, -(n - 1))

/** Round up to two significant figures: 11,319 -> 12,000, 3,654 -> 3,700. */
function niceCeil(minor) {
  const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(minor)) - 1)
  return Math.ceil(minor / magnitude) * magnitude
}

/**
 * Starter budgets from history: the average of the three months before `key` for each
 * category with spend in at least two of them, plus a 5% cushion. Fixed costs such as
 * rent are left out because a budget for them only creates noise.
 */
export function suggestLimits(tx, key, { exclude = ['housing'] } = {}) {
  const months = [1, 2, 3].map((n) => addMonths(key, -n))
  const sums = {}
  for (const m of months) {
    for (const c of categoryTotals(tx, m)) {
      if (exclude.includes(c.category)) continue
      const s = (sums[c.category] ||= { total: 0, months: 0 })
      s.total += c.amount
      s.months += 1
    }
  }
  const out = {}
  for (const [category, s] of Object.entries(sums)) {
    if (s.months < 2) continue
    out[category] = niceCeil(Math.round((s.total / months.length) * 1.05))
  }
  return out
}
