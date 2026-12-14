import { describe, expect, it } from 'vitest'
import { extractDate, parseQuickEntry } from '../src/lib/parser.js'

const TODAY = '2026-12-14' // a Monday
const parse = (s) => parseQuickEntry(s, { today: TODAY })

describe('quick entry: amounts', () => {
  it('reads plain, comma and decimal amounts', () => {
    expect(parse('coffee 180').amountMinor).toBe(18000)
    expect(parse('Rent 22,000').amountMinor).toBe(2200000)
    expect(parse('pharmacy 349.50').amountMinor).toBe(34950)
  })
  it('understands k, lakh and currency symbols', () => {
    expect(parse('salary 85k').amountMinor).toBe(8500000)
    expect(parse('bonus 1.5k').amountMinor).toBe(150000)
    expect(parse('laptop 2 lakh').amountMinor).toBe(20000000)
    expect(parse('lunch ₹450').amountMinor).toBe(45000)
    expect(parse('uber $12.40').amountMinor).toBe(1240)
  })
  it('prefers the number written with a currency symbol', () => {
    expect(parse('2 coffees ₹360').amountMinor).toBe(36000)
  })
  it('reports a missing or invalid amount', () => {
    expect(parse('just some words').issues).toContain('No amount found')
    expect(parse('refund 0').issues).toContain('Amount must be more than zero')
  })
})

describe('quick entry: dates', () => {
  const d = (s) => extractDate(s, TODAY).date
  it('handles relative words', () => {
    expect(d('coffee today')).toBe('2026-12-14')
    expect(d('coffee yesterday')).toBe('2026-12-13')
  })
  it('handles weekdays (14 Dec 2026 is a Monday)', () => {
    expect(d('uber on friday')).toBe('2026-12-11')
    expect(d('uber friday')).toBe('2026-12-11')
    expect(d('uber on monday')).toBe('2026-12-14') // today
    expect(d('uber last monday')).toBe('2026-12-07') // strictly before today
  })
  it('handles day-month and month-day phrases', () => {
    expect(d('rent 5 dec')).toBe('2026-12-05')
    expect(d('rent 5th december')).toBe('2026-12-05')
    expect(d('rent dec 5')).toBe('2026-12-05')
    expect(d('rent 5 dec 2025')).toBe('2025-12-05')
    expect(d('trip 2026-03-09')).toBe('2026-03-09')
  })
  it('reads dd/mm as day first', () => {
    expect(d('bill 03/11')).toBe('2026-11-03')
    expect(d('bill 03/11/2025')).toBe('2025-11-03')
  })
  it('treats a future day-month as last year', () => {
    expect(d('gift 25 dec')).toBe('2025-12-25')
  })
  it('rejects impossible dates instead of guessing', () => {
    expect(d('thing 31 feb')).toBeNull()
  })
  it('keeps the amount when the date contains digits', () => {
    const r = parse('coffee 180 on 5 dec')
    expect(r.amountMinor).toBe(18000)
    expect(r.date).toBe('2026-12-05')
    expect(r.dateFound).toBe(true)
  })
  it('defaults to today when there is no date', () => {
    const r = parse('coffee 180')
    expect(r.date).toBe(TODAY)
    expect(r.dateFound).toBe(false)
  })
})

describe('quick entry: type, category and note', () => {
  it('detects income from keywords and a leading +', () => {
    expect(parse('salary 85000').type).toBe('income')
    expect(parse('+500 from sam').type).toBe('income')
    expect(parse('refund 1200 amazon').type).toBe('income')
    expect(parse('coffee 180').type).toBe('expense')
  })
  it('guesses categories and says when it guessed', () => {
    expect(parse('uber 340')).toMatchObject({ category: 'transport', categoryGuessed: true })
    expect(parse('netflix 649')).toMatchObject({ category: 'subscriptions' })
    expect(parse('salary 85000')).toMatchObject({ category: 'salary' })
    expect(parse('mystery 99')).toMatchObject({ category: 'other', categoryGuessed: false })
  })
  it('builds a clean note', () => {
    expect(parse('spent 180 on coffee yesterday').note).toBe('Coffee')
    expect(parse('paid 22000 for rent').note).toBe('Rent')
    expect(parse('lunch with team 450 on friday').note).toBe('Lunch with team')
  })
  it('falls back to the category name when there is no note', () => {
    expect(parse('450').note).toBe('Other')
  })
  it('handles empty input', () => {
    expect(parse('   ').empty).toBe(true)
  })

  it('flags an explicit future date', () => {
    expect(parseQuickEntry('Concert 2500 2027-03-01', { today: TODAY }).issues).toContain('Date is in the future')
    expect(parseQuickEntry('Concert 2500 yesterday', { today: TODAY }).issues).toEqual([])
  })
})
