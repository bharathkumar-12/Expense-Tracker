<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/EmptyState.vue'
import MonthNav from '@/components/MonthNav.vue'
import TransactionRow from '@/components/TransactionRow.vue'
import { useMonth } from '@/composables/useMonth.js'
import { useTransactionActions } from '@/composables/useTransactionActions.js'
import { useTxDialog } from '@/composables/useTxDialog.js'
import { CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/categories.js'
import { dayLabel, monthLabel } from '@/lib/dates.js'
import { filterTransactions, groupByDay } from '@/lib/ledger.js'
import { fmtMoney } from '@/lib/money.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'

const route = useRoute()
const router = useRouter()
const ledger = useLedgerStore()
const settings = useSettingsStore()
const { openAdd, openEdit } = useTxDialog()
const { removeWithUndo } = useTransactionActions()
const { key, today } = useMonth()

const PAGE = 120
const shown = ref(PAGE)

// Filters live in the URL so a filtered view can be linked or reloaded.
const type = computed(() => (['income', 'expense'].includes(route.query.type) ? route.query.type : 'all'))
const category = computed(() => (CATEGORIES.some((c) => c.id === route.query.cat) ? route.query.cat : 'all'))
const allTime = computed(() => route.query.all === '1')
const q = ref(typeof route.query.q === 'string' ? route.query.q : '')

function setQuery(patch) {
  const next = { ...route.query, ...patch }
  for (const k of Object.keys(next)) if (next[k] === '' || next[k] === 'all' || next[k] == null) delete next[k]
  router.replace({ query: next })
}
let timer
watch(q, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => setQuery({ q: v.trim() }), 200)
})
watch(() => route.query.q, (v) => {
  if ((v || '') !== q.value.trim()) q.value = v || ''
})
watch([type, category, allTime, key, q], () => (shown.value = PAGE))

const filtered = computed(() =>
  filterTransactions(ledger.sorted, { type: type.value, category: category.value, q: q.value, month: allTime.value ? null : key.value }),
)
const visible = computed(() => filtered.value.slice(0, shown.value))
const groups = computed(() => groupByDay(visible.value))
const totals = computed(() => {
  let income = 0
  let expense = 0
  for (const t of filtered.value) t.type === 'income' ? (income += t.amount) : (expense += t.amount)
  return { income, expense }
})
const filtersActive = computed(() => type.value !== 'all' || category.value !== 'all' || q.value.trim() !== '')
const categoryOptions = computed(() => (type.value === 'income' ? INCOME_CATEGORIES : type.value === 'expense' ? EXPENSE_CATEGORIES : CATEGORIES))
const money = (v) => fmtMoney(v, settings.currency)

function clearFilters() {
  q.value = ''
  clearTimeout(timer)
  router.replace({ query: { ...(route.query.m ? { m: route.query.m } : {}), ...(allTime.value ? { all: '1' } : {}) } })
}
function pickType(t) {
  // A category from the other side (income vs expense) would hide everything, so drop it.
  const catType = category.value === 'all' ? null : INCOME_CATEGORIES.some((c) => c.id === category.value) ? 'income' : 'expense'
  setQuery({ type: t, ...(t !== 'all' && catType && catType !== t ? { cat: '' } : {}) })
}
const TYPES = [['all', 'All'], ['expense', 'Expenses'], ['income', 'Income']]
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Transactions</h1>
      <div class="flex flex-wrap items-center gap-3">
        <MonthNav v-if="!allTime" />
        <button type="button" class="btn" :aria-pressed="allTime" @click="setQuery({ all: allTime ? '' : '1' })">{{ allTime ? 'Show one month' : 'All time' }}</button>
      </div>
    </header>

    <section class="card p-4" aria-label="Filters">
      <div class="grid gap-3 md:grid-cols-[1fr_auto_14rem]">
        <div class="relative">
          <label class="sr-only" for="tx-search">Search transactions</label>
          <AppIcon name="search" :size="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="tx-search" v-model="q" class="field !pl-9" type="search" placeholder="Search notes and categories" autocomplete="off" />
        </div>
        <div class="grid grid-cols-3 gap-1 rounded-xl border border-line bg-sunken p-1" role="group" aria-label="Type">
          <button v-for="t in TYPES" :key="t[0]" type="button" class="rounded-lg px-3 py-1.5 text-sm font-medium transition-colors" :class="type === t[0] ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'" :aria-pressed="type === t[0]" @click="pickType(t[0])">{{ t[1] }}</button>
        </div>
        <div>
          <label class="sr-only" for="tx-cat">Category</label>
          <select id="tx-cat" class="field" :value="category" @change="setQuery({ cat: $event.target.value })">
            <option value="all">All categories</option>
            <option v-for="c in categoryOptions" :key="c.id" :value="c.id">{{ c.label }}</option>
          </select>
        </div>
      </div>
    </section>

    <section class="card p-4 sm:p-5" aria-labelledby="tx-list-title">
      <div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="tx-list-title" class="text-sm font-semibold" data-testid="tx-count">{{ filtered.length }} transaction{{ filtered.length === 1 ? '' : 's' }}<span class="font-normal text-muted"> · {{ allTime ? 'all time' : monthLabel(key) }}</span></h2>
        <p v-if="filtered.length" class="num text-xs text-muted">In <span class="font-medium text-ok">{{ money(totals.income) }}</span> · Out <span class="font-medium text-ink">{{ money(totals.expense) }}</span></p>
      </div>

      <EmptyState v-if="!ledger.transactions.length" icon="list" title="No transactions yet" text="Add your first one, or load sample data to explore.">
        <button type="button" class="btn btn-primary" @click="openAdd()">Add a transaction</button>
        <button type="button" class="btn" @click="ledger.loadSample()">Load sample data</button>
      </EmptyState>
      <EmptyState v-else-if="!filtered.length && filtersActive" icon="search" title="No matches" text="Nothing fits those filters in this period.">
        <button type="button" class="btn" @click="clearFilters">Clear filters</button>
        <button v-if="!allTime" type="button" class="btn" @click="setQuery({ all: '1' })">Search all time</button>
      </EmptyState>
      <EmptyState v-else-if="!filtered.length" icon="calendar" :title="`No transactions in ${monthLabel(key)}`" text="Nothing was recorded this month.">
        <button type="button" class="btn btn-primary" @click="openAdd()">Add a transaction</button>
      </EmptyState>

      <div v-else>
        <section v-for="g in groups" :key="g.date" class="mt-3 first:mt-0" :aria-label="dayLabel(g.date, today)">
          <div class="flex items-baseline justify-between border-b border-line pb-1.5 pt-1">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-muted">{{ dayLabel(g.date, today) }}</h3>
            <p class="num text-xs text-muted">{{ fmtMoney(g.net, settings.currency, { sign: true }) }}</p>
          </div>
          <ul class="divide-y divide-line">
            <TransactionRow v-for="t in g.items" :key="t.id" :tx="t" :currency="settings.currency" @edit="openEdit" @remove="removeWithUndo" />
          </ul>
        </section>
        <div v-if="filtered.length > shown" class="mt-4 text-center">
          <button type="button" class="btn" @click="shown += PAGE">Show {{ Math.min(PAGE, filtered.length - shown) }} more</button>
        </div>
      </div>
    </section>
  </div>
</template>
