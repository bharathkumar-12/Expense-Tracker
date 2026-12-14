import { addMonthsToDate, fromISO } from './dates.js'

const DAY = 86_400_000
const normalise = (note) => note.toLowerCase().replace(/[0-9]+/g, '').replace(/[^a-z]+/g, ' ').trim()
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

/**
 * Spot payments that repeat roughly monthly: same (normalised) note, at least three
 * occurrences, amounts within ±10% of the median, gaps of about a month.
 * Good enough to surface subscriptions and bills without any manual setup.
 */
export function detectRecurring(tx, today) {
  const groups = new Map()
  for (const t of tx) {
    if (t.type !== 'expense') continue
    const key = normalise(t.note)
    if (!key) continue
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(t)
  }

  const found = []
  for (const items of groups.values()) {
    if (items.length < 3) continue
    const sorted = [...items].sort((a, b) => (a.date < b.date ? -1 : 1))
    const amount = median(sorted.map((t) => t.amount))
    if (!sorted.every((t) => Math.abs(t.amount - amount) <= amount * 0.1)) continue
    const gaps = sorted.slice(1).map((t, i) => (fromISO(t.date) - fromISO(sorted[i].date)) / DAY)
    if (!gaps.every((g) => g >= 24 && g <= 38)) continue

    const last = sorted[sorted.length - 1]
    let next = addMonthsToDate(last.date, 1)
    while (next < today) next = addMonthsToDate(next, 1) // skipped payments roll forward
    found.push({ note: last.note, category: last.category, amount, count: sorted.length, lastDate: last.date, nextDate: next })
  }
  return found.sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1))
}
