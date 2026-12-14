import { describe, expect, it } from 'vitest'
import { addDays, addMonths, addMonthsToDate, daysInMonth, isValidISO, monthLabel } from '../src/lib/dates.js'
import { fmtMoney, parseAmountText, toMinor } from '../src/lib/money.js'
import { guessCategory, isCategoryOf } from '../src/lib/categories.js'

describe('dates', () => {
  it('validates real calendar dates only', () => {
    expect(isValidISO('2026-02-28')).toBe(true)
    expect(isValidISO('2026-02-30')).toBe(false)
    expect(isValidISO('2024-02-29')).toBe(true)
    expect(isValidISO('2026-13-01')).toBe(false)
    expect(isValidISO('26-1-1')).toBe(false)
  })
  it('does month arithmetic across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-03', -14)).toBe('2025-01')
    expect(daysInMonth('2024-02')).toBe(29)
    expect(daysInMonth('2026-02')).toBe(28)
  })
  it('clamps the day when adding months to a date', () => {
    expect(addMonthsToDate('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsToDate('2026-12-15', 1)).toBe('2027-01-15')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('labels months', () => {
    expect(monthLabel('2026-12')).toBe('December 2026')
    expect(monthLabel('2026-03', { short: true })).toBe('Mar')
  })
})

describe('money', () => {
  it('converts to integer minor units without float drift', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30)
    expect(toMinor(1234.565)).toBe(123457)
    expect(toMinor('19.99')).toBe(1999)
  })
  it('formats by currency, dropping .00 for whole amounts', () => {
    expect(fmtMoney(125000000, 'INR')).toBe('₹12,50,000') // Indian lakh grouping
    expect(fmtMoney(12500000000, 'INR')).toBe('₹12,50,00,000')
    expect(fmtMoney(123456, 'USD')).toBe('$1,234.56')
    expect(fmtMoney(123400, 'USD')).toBe('$1,234')
    expect(fmtMoney(-45000, 'INR')).toBe('−₹450')
    expect(fmtMoney(45000, 'INR', { sign: true })).toBe('+₹450')
    expect(fmtMoney(null)).toBe('–')
  })
  it('parses human amounts', () => {
    expect(parseAmountText('1,250.50')).toBe(1250.5)
    expect(parseAmountText('2k')).toBe(2000)
    expect(parseAmountText('1.5 lakh')).toBe(150000)
    expect(parseAmountText('abc')).toBeNull()
    expect(parseAmountText('12abc')).toBeNull()
  })
})

describe('categories', () => {
  it('guesses by whole word, preferring the longest keyword', () => {
    expect(guessCategory('Uber to airport', 'expense')).toBe('transport')
    expect(guessCategory('swiggy dinner', 'expense')).toBe('food')
    expect(guessCategory('Monthly salary', 'income')).toBe('salary')
    expect(guessCategory('cabinet', 'expense')).toBeNull() // "cab" must not match inside a word
    expect(guessCategory('coffees', 'expense')).toBe('food') // simple plural
  })
  it('keeps income and expense categories apart', () => {
    expect(isCategoryOf('salary', 'income')).toBe(true)
    expect(isCategoryOf('salary', 'expense')).toBe(false)
  })
})
