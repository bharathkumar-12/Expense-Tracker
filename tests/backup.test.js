import { describe, expect, it } from 'vitest'
import { buildBackup, importCsv, parseBackup, parseCsv, sanitizeLimits, sanitizeTransaction, transactionsToCsv } from '../src/lib/backup.js'

const good = { id: 'a', type: 'expense', amount: 12345, category: 'food', note: 'Lunch', date: '2026-12-01', createdAt: 1 }

describe('sanitizeTransaction', () => {
  it('accepts a valid record unchanged', () => {
    expect(sanitizeTransaction(good)).toEqual(good)
  })
  it('rejects bad types, amounts and dates', () => {
    expect(sanitizeTransaction({ ...good, type: 'transfer' })).toBeNull()
    expect(sanitizeTransaction({ ...good, amount: 12.5 })).toBeNull() // must be integer minor units
    expect(sanitizeTransaction({ ...good, amount: -5 })).toBeNull()
    expect(sanitizeTransaction({ ...good, amount: 0 })).toBeNull()
    expect(sanitizeTransaction({ ...good, date: '2026-02-30' })).toBeNull()
    expect(sanitizeTransaction(null)).toBeNull()
  })
  it('repairs a category that does not fit the type, and trims long notes', () => {
    expect(sanitizeTransaction({ ...good, category: 'salary' }).category).toBe('other')
    expect(sanitizeTransaction({ ...good, note: 'x'.repeat(500) }).note).toHaveLength(120)
    expect(sanitizeTransaction({ ...good, note: '   ' }).note).toBe('Dining & coffee')
  })
  it('does not let unexpected fields through', () => {
    expect(sanitizeTransaction({ ...good, evil: '<img onerror=1>' })).not.toHaveProperty('evil')
  })
})

describe('JSON backup', () => {
  const backup = buildBackup({ transactions: [good], limits: { food: 500000 }, currency: 'USD' })
  it('round-trips', () => {
    const r = parseBackup(JSON.stringify(backup))
    expect(r.transactions).toEqual([good])
    expect(r.limits).toEqual({ food: 500000 })
    expect(r.currency).toBe('USD')
    expect(r.skipped).toBe(0)
  })
  it('rejects foreign or malformed files with a readable error', () => {
    expect(parseBackup('not json').error).toMatch(/not valid JSON/)
    expect(parseBackup('{"hello":1}').error).toMatch(/does not look like a backup/)
  })
  it('skips bad records and counts them', () => {
    const r = parseBackup(JSON.stringify({ ...backup, transactions: [good, { nope: true }, { ...good, amount: -1 }] }))
    expect(r.transactions).toHaveLength(1)
    expect(r.skipped).toBe(2)
  })
  it('drops invalid limits and unknown currencies', () => {
    expect(sanitizeLimits({ food: 100, salary: 100, groceries: -5, travel: 1.5 })).toEqual({ food: 100 })
    expect(parseBackup(JSON.stringify({ ...backup, currency: 'XXX' })).currency).toBeNull()
  })
})

describe('CSV', () => {
  it('parses quotes, escaped quotes, CRLF and a BOM', () => {
    expect(parseCsv('﻿a,b\r\n"x,1","say ""hi"""\r\n')).toEqual([['a', 'b'], ['x,1', 'say "hi"']])
  })
  it('exports with formula-injection protection and round-trips through import', () => {
    const rows = [
      { ...good, id: '1', note: '=HYPERLINK("http://evil")', amount: 1000 },
      { ...good, id: '2', type: 'income', category: 'salary', note: 'Pay, monthly', amount: 850000, date: '2026-12-02' },
    ]
    const csv = transactionsToCsv(rows)
    expect(csv).toContain("'=HYPERLINK")
    const back = importCsv(csv)
    expect(back.skipped).toEqual([])
    expect(back.transactions.map((t) => [t.type, t.category, t.amount, t.date])).toEqual([
      ['expense', 'food', 1000, '2026-12-01'],
      ['income', 'salary', 850000, '2026-12-02'],
    ])
  })
  it('imports flexible files: dd/mm/yyyy dates, signed amounts, guessed categories', () => {
    const r = importCsv('Date,Amount,Note\n03/12/2026,-450,Uber ride\n04/12/2026,1200,\n31/02/2026,5,x\n05/12/2026,abc,y')
    expect(r.transactions).toHaveLength(2)
    expect(r.transactions[0]).toMatchObject({ date: '2026-12-03', type: 'expense', category: 'transport', amount: 45000 })
    expect(r.skipped.map((s) => s.reason)).toEqual(['Invalid date', 'Invalid amount'])
    expect(r.skipped[0].line).toBe(4)
  })
  it('explains unusable files', () => {
    expect(importCsv('just one line').error).toMatch(/no data rows/)
    expect(importCsv('Foo,Bar\n1,2').error).toMatch(/Date and Amount/)
  })
})
