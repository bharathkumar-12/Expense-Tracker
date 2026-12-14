import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { newId, sanitizeLimits, sanitizeTransaction } from '@/lib/backup.js'
import { DEMO_LIMITS, generateDemo } from '@/lib/demo.js'
import { sortTransactions } from '@/lib/ledger.js'
import { load, save } from '@/lib/storage.js'

const isSample = (t) => t.id.startsWith('demo-')
const sameLimits = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())

/** Transactions and budgets: the only data the app owns. Persisted to localStorage. */
export const useLedgerStore = defineStore('ledger', () => {
  const saved = load('ledger', null)
  const firstRun = saved == null
  const seed = firstRun ? generateDemo() : null

  const transactions = ref(firstRun ? seed.transactions : (saved.transactions || []).map(sanitizeTransaction).filter(Boolean))
  const limits = ref(firstRun ? { ...DEMO_LIMITS } : sanitizeLimits(saved.limits))
  const storageOk = ref(true)

  watch(
    [transactions, limits],
    () => {
      storageOk.value = save('ledger', { transactions: transactions.value, limits: limits.value })
    },
    { deep: true, immediate: firstRun },
  )

  const sorted = computed(() => sortTransactions(transactions.value))
  const hasSample = computed(() => transactions.value.some(isSample))
  const earliestMonth = computed(() => (transactions.value.length ? transactions.value.reduce((min, t) => (t.date < min ? t.date : min), '9999-99-99').slice(0, 7) : null))

  /** Add a transaction; returns the stored record, or null if it was invalid. */
  function add(draft) {
    const tx = sanitizeTransaction({ ...draft, id: newId(), createdAt: Date.now() })
    if (!tx) return null
    transactions.value.push(tx)
    return tx
  }

  function update(id, patch) {
    const i = transactions.value.findIndex((t) => t.id === id)
    if (i < 0) return null
    const next = sanitizeTransaction({ ...transactions.value[i], ...patch, id })
    if (!next) return null
    transactions.value[i] = next
    return next
  }

  function remove(id) {
    const i = transactions.value.findIndex((t) => t.id === id)
    if (i < 0) return null
    return transactions.value.splice(i, 1)[0]
  }

  function restore(tx) {
    if (!transactions.value.some((t) => t.id === tx.id)) transactions.value.push(tx)
  }

  function setLimit(category, minor) {
    const next = { ...limits.value }
    if (minor > 0) next[category] = minor
    else delete next[category]
    limits.value = next
  }

  function setLimits(next) {
    limits.value = sanitizeLimits(next)
  }

  /** Merge imported rows, skipping ones that already exist (same day, amount, type and note). */
  function merge(rows) {
    const sig = (t) => `${t.date}|${t.type}|${t.amount}|${t.note.toLowerCase()}`
    const seen = new Set(transactions.value.map(sig))
    let added = 0
    for (const row of rows) {
      const s = sig(row)
      if (seen.has(s)) continue
      seen.add(s)
      transactions.value.push({ ...row, id: newId() })
      added++
    }
    return { added, duplicates: rows.length - added }
  }

  function replaceAll({ transactions: tx, limits: lim }) {
    transactions.value = tx
    limits.value = lim
  }

  function loadSample() {
    const demo = generateDemo()
    const have = new Set(transactions.value.filter(isSample).map((t) => t.id))
    transactions.value.push(...demo.transactions.filter((t) => !have.has(t.id)))
    if (!Object.keys(limits.value).length) limits.value = { ...DEMO_LIMITS }
  }

  /** Remove the sample transactions only; anything the user entered stays. */
  function clearSample() {
    transactions.value = transactions.value.filter((t) => !isSample(t))
    if (sameLimits(limits.value, DEMO_LIMITS)) limits.value = {}
  }

  function eraseAll() {
    transactions.value = []
    limits.value = {}
  }

  return { transactions, limits, storageOk, sorted, hasSample, earliestMonth, add, update, remove, restore, setLimit, setLimits, merge, replaceAll, loadSample, clearSample, eraseAll }
})
