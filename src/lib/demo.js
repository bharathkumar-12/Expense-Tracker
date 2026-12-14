import { addMonths, daysInMonth, fromISO, isValidISO, monthKey, todayISO } from './dates.js'
import { toMinor } from './money.js'
import { mulberry32 } from './prng.js'

/** Starter budgets in minor units, matched to the demo spending pattern. */
export const DEMO_LIMITS = Object.fromEntries(
  Object.entries({ groceries: 12000, food: 4500, transport: 4500, shopping: 6000, entertainment: 2500, utilities: 5000, subscriptions: 1200, health: 3000 }).map(([k, v]) => [k, toMinor(v)]),
)

/**
 * Six months of believable personal-finance history ending today. Deterministic, so
 * screenshots and tests are stable. Nothing here is real.
 */
export function generateDemo(today = todayISO()) {
  const rng = mulberry32(2026)
  const between = (lo, hi) => Math.round(lo + rng() * (hi - lo))
  const roundTo = (x, step) => Math.round(x / step) * step
  const pick = (xs) => xs[Math.floor(rng() * xs.length)]
  const out = []
  let n = 0
  const add = (date, type, category, note, major) => {
    if (!isValidISO(date) || date > today) return
    out.push({ id: `demo-${++n}`, type, category, note, amount: toMinor(major), date, createdAt: fromISO(date).getTime() + n })
  }

  const endKey = monthKey(today)
  for (let i = 5; i >= 0; i--) {
    const key = addMonths(endKey, -i)
    const dim = daysInMonth(key)
    const day = (d) => `${key}-${String(Math.min(d, dim)).padStart(2, '0')}`

    add(day(1), 'income', 'salary', 'Salary', 85000)
    if (i === 2) add(day(26), 'income', 'other-income', 'Annual bonus', 40000)
    if (i % 2 === 1) add(day(between(10, 20)), 'income', 'freelance', 'Freelance project', roundTo(between(14000, 32000), 500))

    add(day(5), 'expense', 'housing', 'Rent', 22000)
    add(day(between(11, 14)), 'expense', 'utilities', 'Electricity bill', between(1300, 2700))
    add(day(8), 'expense', 'utilities', 'Internet', 999)
    add(day(10), 'expense', 'utilities', 'Mobile recharge', 499)
    add(day(3), 'expense', 'subscriptions', 'Spotify', 119)
    add(day(14), 'expense', 'subscriptions', 'Netflix', 649)
    add(day(20), 'expense', 'subscriptions', 'iCloud storage', 75)
    add(day(2), 'expense', 'health', 'Gym membership', 1500)
    add(day(12), 'expense', 'transport', 'Metro card recharge', 500)

    for (let d = 1; d <= dim; d++) {
      if (fromISO(day(d)).getDay() === 6) add(day(d), 'expense', 'groceries', pick(['DMart', 'BigBasket', 'Local market']), roundTo(between(1600, 3600), 10))
    }
    for (let k = 0; k < between(7, 10); k++) {
      const kind = pick(['coffee', 'lunch', 'dinner', 'delivery'])
      if (kind === 'coffee') add(day(between(1, dim)), 'expense', 'food', 'Coffee', roundTo(between(180, 320), 10))
      else if (kind === 'lunch') add(day(between(1, dim)), 'expense', 'food', 'Lunch with team', roundTo(between(350, 720), 10))
      else if (kind === 'dinner') add(day(between(1, dim)), 'expense', 'food', 'Dinner out', roundTo(between(900, 2300), 50))
      else add(day(between(1, dim)), 'expense', 'food', 'Swiggy order', roundTo(between(320, 780), 10))
    }
    for (let k = 0; k < between(6, 10); k++) add(day(between(1, dim)), 'expense', 'transport', pick(['Uber', 'Uber', 'Auto ride', 'Cab to airport']), roundTo(between(140, 620), 10))
    for (let k = 0; k < between(1, 3); k++) add(day(between(1, dim)), 'expense', 'shopping', pick(['Amazon order', 'Myntra', 'Headphones', 'Home decor', 'Running shoes']), roundTo(between(800, 6500), 50))
    if (rng() < 0.6) add(day(between(1, dim)), 'expense', 'health', 'Pharmacy', roundTo(between(300, 1200), 10))
    add(day(between(1, dim)), 'expense', 'entertainment', pick(['Movie night', 'Concert tickets', 'Board game cafe']), roundTo(between(600, 1100), 50))

    if (i === 3) {
      add(day(9), 'expense', 'travel', 'Flights to Goa', 14500)
      add(day(10), 'expense', 'travel', 'Beach hotel', 9800)
    }
    if (i === 4) add(day(17), 'expense', 'education', 'Online course', 2999)
  }
  return { transactions: out, limits: { ...DEMO_LIMITS } }
}
