import { addMonths, daysInMonth, fromISO, monthKey, monthLabel, shortDate } from './dates.js'
import { getCategory } from './categories.js'
import { budgetStatus, categoryTotals, monthTotals, projectSpend } from './ledger.js'
import { detectRecurring } from './recurring.js'
import { fmtMoney } from './money.js'

const RANK = { bad: 0, warn: 1, good: 2, info: 3 }
const MIN_DAYS_FOR_TRENDS = 7

/**
 * Plain-language observations for a month. Rule-based, so every line is explainable
 * and testable; there is no model behind it.
 */
export function buildInsights({ tx, limits, key, today, currency }) {
  const money = (v) => fmtMoney(v, currency)
  const totals = monthTotals(tx, key)
  if (!totals.count) return []

  const isCurrent = monthKey(today) === key
  const elapsed = isCurrent ? Number(today.slice(8)) : daysInMonth(key)
  const items = []

  // 1. Budgets: over, or on pace to go over
  const budget = budgetStatus({ limits, tx, key, today })
  for (const row of budget.rows.filter((r) => r.status !== 'ok').slice(0, 2)) {
    const label = getCategory(row.category).label
    if (row.status === 'over') {
      items.push({ id: `over:${row.category}`, tone: 'bad', title: `${label} is over budget`, detail: `${money(row.spent)} spent against ${money(row.limit)}, ${money(row.spent - row.limit)} over.` })
    } else if (isCurrent && row.projected != null && row.projected > row.limit) {
      items.push({ id: `pace:${row.category}`, tone: 'warn', title: `${label} is on pace to go over`, detail: `${money(row.spent)} so far; at this rate about ${money(row.projected)} by month end against a ${money(row.limit)} budget.` })
    } else {
      items.push({ id: `near:${row.category}`, tone: 'warn', title: `${label} is nearly used up`, detail: `${Math.round(row.pct * 100)}% of the ${money(row.limit)} budget, ${money(row.remaining)} left.` })
    }
  }

  // 2. Savings rate
  if (totals.income > 0) {
    const pct = Math.round((totals.net / totals.income) * 100)
    if (totals.net >= 0) {
      items.push({ id: 'savings', tone: pct >= 20 ? 'good' : 'info', title: `You kept ${pct}% of your income`, detail: `${money(totals.net)} left after ${money(totals.expense)} of spending${isCurrent ? ' so far' : ''}.` })
    } else {
      items.push({ id: 'savings', tone: 'bad', title: 'Spending is above income', detail: `${money(totals.expense)} out against ${money(totals.income)} in, a gap of ${money(-totals.net)}.` })
    }
  }

  // 3. Biggest category change versus last month (pace-adjusted while the month is in progress)
  if (!isCurrent || elapsed >= MIN_DAYS_FOR_TRENDS) {
    const prevKey = addMonths(key, -1)
    const prev = categoryTotals(tx, prevKey)
    const prevTotal = prev.reduce((s, c) => s + c.amount, 0)
    if (prevTotal > 0) {
      const prevBy = Object.fromEntries(prev.map((c) => [c.category, c.amount]))
      const changes = categoryTotals(tx, key)
        .map((c) => ({ category: c.category, now: isCurrent ? projectSpend(tx, key, today, c.category) : c.amount, before: prevBy[c.category] || 0 }))
        .filter((c) => c.now != null && c.before > 0)
        .map((c) => ({ ...c, diff: c.now - c.before, pct: (c.now - c.before) / c.before }))
        .filter((c) => Math.abs(c.diff) >= prevTotal * 0.05 && Math.abs(c.pct) >= 0.25)
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      const top = changes[0]
      if (top) {
        const label = getCategory(top.category).label
        const up = top.diff > 0
        items.push({
          id: `change:${top.category}`,
          tone: up ? 'warn' : 'good',
          title: `${label} ${up ? 'up' : 'down'} ${Math.round(Math.abs(top.pct) * 100)}% on last month`,
          detail: `${isCurrent ? 'On pace for' : ''} ${money(top.now)} versus ${money(top.before)} in ${monthLabel(prevKey)}.`.trim(),
        })
      }
    }
  }

  // 4. Recurring payments
  const recurring = detectRecurring(tx, today)
  if (recurring.length) {
    const monthly = recurring.reduce((s, r) => s + r.amount, 0)
    const soon = !isCurrent ? null : recurring.find((r) => (fromISO(r.nextDate) - fromISO(today)) / 86_400_000 <= 7)
    items.push({
      id: 'recurring',
      tone: 'info',
      title: `${recurring.length} recurring payments, about ${money(monthly)} a month`,
      detail: soon ? `Next up: ${soon.note} (${money(soon.amount)}) on ${shortDate(soon.nextDate)}.` : 'Detected from payments that repeat about monthly.',
    })
  }

  return items.sort((a, b) => RANK[a.tone] - RANK[b.tone]).slice(0, 5)
}
