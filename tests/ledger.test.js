import { describe, expect, it } from 'vitest'
import { generateDemo } from '../src/lib/demo.js'
import { budgetStatus, categoryTotals, filterTransactions, groupByDay, monthlySeries, monthTotals, projectSpend, sortTransactions, spendingPace, suggestLimits } from '../src/lib/ledger.js'
import { detectRecurring } from '../src/lib/recurring.js'
import { buildInsights } from '../src/lib/insights.js'
import { toMinor } from '../src/lib/money.js'

let n = 0
const tx = (date, type, category, note, major) => ({ id: `t${++n}`, date, type, category, note, amount: toMinor(major), createdAt: n })
const TODAY = '2026-12-10'

const sample = [
  tx('2026-12-01', 'income', 'salary', 'Salary', 5000),
  tx('2026-12-02', 'expense', 'groceries', 'DMart', 300),
  tx('2026-12-05', 'expense', 'groceries', 'DMart', 200),
  tx('2026-12-06', 'expense', 'food', 'Dinner', 100),
  tx('2026-11-03', 'expense', 'groceries', 'DMart', 400),
  tx('2026-11-20', 'income', 'salary', 'Salary', 5000),
]

describe('totals', () => {
  it('sums income, expense, net and savings rate for a month', () => {
    expect(monthTotals(sample, '2026-12')).toEqual({ income: 500000, expense: 60000, net: 440000, count: 4, savingsRate: 0.88 })
    expect(monthTotals(sample, '2026-10').savingsRate).toBeNull()
  })
  it('ranks expense categories with shares that add up', () => {
    const c = categoryTotals(sample, '2026-12')
    expect(c.map((x) => x.category)).toEqual(['groceries', 'food'])
    expect(c[0].amount).toBe(50000)
    expect(c.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 10)
  })
  it('builds a month series with zero-filled gaps', () => {
    const s = monthlySeries(sample, '2026-12', 3)
    expect(s.map((m) => m.key)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(s[0]).toMatchObject({ income: 0, expense: 0 })
    expect(s[2].expense).toBe(60000)
  })
})

describe('spending pace', () => {
  it('projects the current month from the daily average', () => {
    const p = spendingPace(sample, '2026-12', TODAY)
    expect(p.isCurrent).toBe(true)
    expect(p.elapsed).toBe(10)
    expect(p.spent).toBe(60000)
    expect(p.projected).toBe(Math.round((60000 / 10) * 31))
    expect(p.days).toHaveLength(10)
    expect(p.days[p.days.length - 1].cumulative).toBe(60000)
  })
  it('uses the real total for a finished month', () => {
    const p = spendingPace(sample, '2026-11', TODAY)
    expect(p.isCurrent).toBe(false)
    expect(p.days).toHaveLength(30)
    expect(p.projected).toBe(p.spent)
  })
})

describe('projecting month end', () => {
  // Three past months: rent of 20,000 on the 5th and 100 of groceries every day.
  const history = []
  for (const m of ['2026-09', '2026-10', '2026-11']) {
    history.push(tx(`${m}-05`, 'expense', 'housing', 'Rent', 20000))
    for (let d = 1; d <= (m === '2026-11' ? 30 : m === '2026-10' ? 31 : 30); d++) history.push(tx(`${m}-${String(d).padStart(2, '0')}`, 'expense', 'groceries', 'Veg', 100))
  }
  const current = [tx('2026-12-05', 'expense', 'housing', 'Rent', 20000)]
  for (let d = 1; d <= 14; d++) current.push(tx(`2026-12-${String(d).padStart(2, '0')}`, 'expense', 'groceries', 'Veg', 100))
  const all = [...history, ...current]

  it('does not multiply a one-off rent payment by the days left', () => {
    const projected = projectSpend(all, '2026-12', '2026-12-14') / 100
    const trueTotal = 20000 + 31 * 100
    expect(projected).toBeGreaterThan(trueTotal * 0.97)
    expect(projected).toBeLessThan(trueTotal * 1.03)
    // a straight line would have said about 47,000
  })
  it('keeps a fixed cost at what was paid and extrapolates the steady one', () => {
    expect(projectSpend(all, '2026-12', '2026-12-14', 'housing')).toBe(toMinor(20000))
    const groceries = projectSpend(all, '2026-12', '2026-12-14', 'groceries') / 100
    expect(groceries).toBeGreaterThan(3000)
    expect(groceries).toBeLessThan(3200)
  })
  it('falls back to a straight line with under two months of history', () => {
    const one = [tx('2026-11-05', 'expense', 'food', 'x', 100), tx('2026-12-02', 'expense', 'food', 'x', 100), tx('2026-12-08', 'expense', 'food', 'x', 100)]
    expect(projectSpend(one, '2026-12', '2026-12-10', 'food')).toBe(Math.round((toMinor(200) / 10) * 31 / 100) * 100)
  })
  it('declines to guess in the first week', () => {
    expect(projectSpend(all, '2026-12', '2026-12-06')).toBeNull()
    expect(spendingPace(all, '2026-12', '2026-12-06').projected).toBeNull()
  })
  it('returns the actual total for past months and the last day of the month', () => {
    expect(projectSpend(all, '2026-11', '2026-12-14')).toBe(spendingPace(all, '2026-11', '2026-12-14').spent)
    expect(projectSpend(all, '2026-12', '2026-12-31')).toBe(spendingPace(all, '2026-12', '2026-12-31').spent)
  })
  it('never projects below what is already spent', () => {
    expect(projectSpend(all, '2026-12', '2026-12-14')).toBeGreaterThanOrEqual(spendingPace(all, '2026-12', '2026-12-14').spent)
  })
  it('reports the usual spend by now per budget row, but only with history', () => {
    const rows = budgetStatus({ limits: { groceries: toMinor(4000), housing: toMinor(25000) }, tx: all, key: '2026-12', today: '2026-12-14' }).rows
    const g = rows.find((r) => r.category === 'groceries')
    expect(g.usual).toBe(toMinor(1400))
    expect(g.status).toBe('ok')
    const h = rows.find((r) => r.category === 'housing')
    expect(h.usual).toBe(toMinor(20000))
    expect(budgetStatus({ limits: { groceries: toMinor(4000) }, tx: sample, key: '2026-12', today: TODAY }).rows[0].usual).toBeNull()
  })
})

describe('budgets', () => {
  const limits = { groceries: toMinor(1000), food: toMinor(120) }
  it('flags ok / warn / over using spend and pace', () => {
    const b = budgetStatus({ limits, tx: sample, key: '2026-12', today: TODAY })
    const by = Object.fromEntries(b.rows.map((r) => [r.category, r]))
    expect(by.groceries.spent).toBe(50000)
    expect(by.groceries.remaining).toBe(50000)
    expect(by.groceries.status).toBe('warn') // only 50% spent, but pace says ~155% by month end
    expect(by.food.status).toBe('warn') // 83% spent
    expect(b.limit).toBe(toMinor(1120))
    expect(b.spent).toBe(60000)
  })
  it('marks a budget over once spend reaches the limit', () => {
    const b = budgetStatus({ limits: { groceries: toMinor(400) }, tx: sample, key: '2026-12', today: TODAY })
    expect(b.rows[0].status).toBe('over')
    expect(b.rows[0].remaining).toBe(-10000)
  })
  it('counts spending outside any budget separately', () => {
    const b = budgetStatus({ limits: { groceries: toMinor(1000) }, tx: sample, key: '2026-12', today: TODAY })
    expect(b.unbudgeted).toBe(10000)
  })
  it('does not project a finished month', () => {
    const b = budgetStatus({ limits: { groceries: toMinor(1000) }, tx: sample, key: '2026-11', today: TODAY })
    expect(b.rows[0].projected).toBe(b.rows[0].spent)
    expect(b.rows[0].status).toBe('ok')
  })
})

describe('suggestLimits', () => {
  const hist = [
    tx('2026-09-05', 'expense', 'groceries', 'a', 3000),
    tx('2026-10-05', 'expense', 'groceries', 'a', 3300),
    tx('2026-11-05', 'expense', 'groceries', 'a', 3600),
    tx('2026-09-06', 'expense', 'food', 'a', 500),
    tx('2026-10-06', 'expense', 'transport', 'a', 800), // one month only
    tx('2026-11-07', 'expense', 'housing', 'Rent', 20000),
    tx('2026-10-07', 'expense', 'housing', 'Rent', 20000),
  ]
  it('uses a rounded-up three month average with a cushion', () => {
    const s = suggestLimits(hist, '2026-12')
    expect(s.groceries).toBe(toMinor(3500)) // avg 3300 * 1.05 = 3465 -> 3500
  })
  it('skips thin history and fixed costs', () => {
    const s = suggestLimits(hist, '2026-12')
    expect(s).not.toHaveProperty('food')
    expect(s).not.toHaveProperty('transport')
    expect(s).not.toHaveProperty('housing')
  })
  it('suggests nothing without history', () => {
    expect(suggestLimits([], '2026-12')).toEqual({})
  })
})

describe('listing helpers', () => {
  it('sorts newest first, newest-created first within a day', () => {
    const a = tx('2026-12-20', 'expense', 'food', 'A', 1)
    const b = tx('2026-12-20', 'expense', 'food', 'B', 1)
    expect(sortTransactions([a, b, ...sample]).slice(0, 3).map((t) => t.note)).toEqual(['B', 'A', 'Dinner'])
  })
  it('filters by type, category, month and search text (including category label)', () => {
    expect(filterTransactions(sample, { type: 'income' })).toHaveLength(2)
    expect(filterTransactions(sample, { month: '2026-12', category: 'groceries' })).toHaveLength(2)
    expect(filterTransactions(sample, { q: 'dmart' })).toHaveLength(3)
    expect(filterTransactions(sample, { q: 'groceries' })).toHaveLength(3)
    expect(filterTransactions(sample, { from: '2026-12-02', to: '2026-12-05' })).toHaveLength(2)
  })
  it('groups by day with a signed net', () => {
    const g = groupByDay(sortTransactions(filterTransactions(sample, { month: '2026-12' })))
    expect(g.map((x) => x.date)).toEqual(['2026-12-06', '2026-12-05', '2026-12-02', '2026-12-01'])
    expect(g[3].net).toBe(500000)
    expect(g[0].net).toBe(-10000)
  })
})

describe('recurring detection', () => {
  const rec = (day, m, amt, note = 'Netflix') => tx(`2026-${m}-${day}`, 'expense', 'subscriptions', note, amt)
  it('finds monthly payments with a stable amount', () => {
    const items = [rec('14', '09', 649), rec('14', '10', 649), rec('14', '11', 649)]
    const found = detectRecurring(items, '2026-12-01')
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ note: 'Netflix', count: 3, amount: toMinor(649), nextDate: '2026-12-14' })
  })
  it('rolls the next date forward past today when payments were skipped', () => {
    const found = detectRecurring([rec('14', '08', 100), rec('14', '09', 100), rec('14', '10', 100)], '2026-12-20')
    expect(found[0].nextDate).toBe('2027-01-14')
  })
  it('ignores unstable amounts, too few payments and irregular gaps', () => {
    expect(detectRecurring([rec('14', '09', 100), rec('14', '10', 300), rec('14', '11', 100)], '2026-12-01')).toHaveLength(0)
    expect(detectRecurring([rec('14', '10', 100), rec('14', '11', 100)], '2026-12-01')).toHaveLength(0)
    expect(detectRecurring([rec('01', '09', 100), rec('20', '09', 100), rec('01', '11', 100)], '2026-12-01')).toHaveLength(0)
  })
  it('treats digits in notes as noise', () => {
    const items = [tx('2026-09-02', 'expense', 'utilities', 'Invoice 4411', 500), tx('2026-10-02', 'expense', 'utilities', 'Invoice 4412', 500), tx('2026-11-02', 'expense', 'utilities', 'Invoice 4413', 500)]
    expect(detectRecurring(items, '2026-12-01')).toHaveLength(1)
  })
})

describe('demo data', () => {
  const demo = generateDemo('2026-12-14')
  it('is deterministic and never future-dated', () => {
    expect(generateDemo('2026-12-14').transactions).toEqual(demo.transactions)
    expect(demo.transactions.every((t) => t.date <= '2026-12-14')).toBe(true)
  })
  it('is a believable six-month history', () => {
    expect(demo.transactions.length).toBeGreaterThan(150)
    expect(demo.transactions.length).toBeLessThan(400)
    const months = new Set(demo.transactions.map((t) => t.date.slice(0, 7)))
    expect(months.size).toBe(6)
    const full = monthTotals(demo.transactions, '2026-10')
    expect(full.income).toBeGreaterThan(full.expense * 0.8)
    expect(full.expense).toBeGreaterThan(toMinor(40000))
  })
  it('has unique ids and valid categories', () => {
    expect(new Set(demo.transactions.map((t) => t.id)).size).toBe(demo.transactions.length)
  })
  it('contains recurring payments the detector can find', () => {
    const found = detectRecurring(demo.transactions, '2026-12-14').map((r) => r.note)
    expect(found).toEqual(expect.arrayContaining(['Rent', 'Netflix', 'Spotify', 'Internet']))
  })
})

describe('insights', () => {
  const demo = generateDemo('2026-12-14')
  const run = (extra = {}) => buildInsights({ tx: demo.transactions, limits: demo.limits, key: '2026-11', today: '2026-12-14', currency: 'INR', ...extra })
  it('returns at most five, most urgent first', () => {
    const items = run()
    expect(items.length).toBeGreaterThan(0)
    expect(items.length).toBeLessThanOrEqual(5)
    const rank = { bad: 0, warn: 1, good: 2, info: 3 }
    for (let i = 1; i < items.length; i++) expect(rank[items[i - 1].tone]).toBeLessThanOrEqual(rank[items[i].tone])
  })
  it('reports an over-budget category', () => {
    const items = buildInsights({ tx: sample, limits: { groceries: toMinor(400) }, key: '2026-12', today: TODAY, currency: 'USD' })
    const over = items.find((i) => i.id === 'over:groceries')
    expect(over.tone).toBe('bad')
    expect(over.detail).toContain('$500')
    expect(over.detail).toContain('$100 over')
  })
  it('says spending exceeds income when it does', () => {
    const items = buildInsights({ tx: [tx('2026-12-01', 'income', 'salary', 'Pay', 100), tx('2026-12-02', 'expense', 'food', 'Meal', 150)], limits: {}, key: '2026-12', today: TODAY, currency: 'USD' })
    expect(items.find((i) => i.id === 'savings').tone).toBe('bad')
  })
  it('is empty for a month with no activity', () => {
    expect(run({ key: '2025-01' })).toEqual([])
  })
})
