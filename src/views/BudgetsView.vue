<script setup>
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BudgetRow from '@/components/BudgetRow.vue'
import EmptyState from '@/components/EmptyState.vue'
import MonthNav from '@/components/MonthNav.vue'
import { useMonth } from '@/composables/useMonth.js'
import { useToast } from '@/composables/useToast.js'
import { EXPENSE_CATEGORIES, getCategory } from '@/lib/categories.js'
import { monthLabel } from '@/lib/dates.js'
import { budgetStatus, suggestLimits } from '@/lib/ledger.js'
import { MAX_AMOUNT_MINOR, currencySymbol, fmtMoney, parseAmountText, toMinor } from '@/lib/money.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'

const ledger = useLedgerStore()
const settings = useSettingsStore()
const { push } = useToast()
const { key, today } = useMonth()

const currency = computed(() => settings.currency)
const status = computed(() => budgetStatus({ limits: ledger.limits, tx: ledger.transactions, key: key.value, today: today.value }))
const suggestions = computed(() => {
  const s = suggestLimits(ledger.transactions, key.value)
  return Object.fromEntries(Object.entries(s).filter(([id]) => !(ledger.limits[id] > 0)))
})
const suggestionCount = computed(() => Object.keys(suggestions.value).length)
const available = computed(() => EXPENSE_CATEGORIES.filter((c) => !(ledger.limits[c.id] > 0)))
const money = (v) => fmtMoney(v, currency.value)

const picked = ref('')
// Default to the first category still without a budget, so the select is never blank.
const newCategory = computed({
  get: () => (available.value.some((c) => c.id === picked.value) ? picked.value : available.value[0]?.id || ''),
  set: (v) => (picked.value = v),
})
const newAmount = ref('')
const addError = ref('')

function addBudget() {
  const cat = newCategory.value
  const major = parseAmountText(newAmount.value)
  const minor = major == null ? null : toMinor(major)
  if (!cat) return
  if (!minor || minor <= 0 || minor > MAX_AMOUNT_MINOR) {
    addError.value = 'Enter a monthly amount greater than zero.'
    return
  }
  ledger.setLimit(cat, minor)
  push(`Budget set for ${getCategory(cat).label}: ${money(minor)} a month`)
  newAmount.value = ''
  picked.value = ''
  addError.value = ''
}

function save(category, minor) {
  ledger.setLimit(category, minor)
  push(`${getCategory(category).label} budget is now ${money(minor)} a month`)
}

function remove(category) {
  const before = ledger.limits[category]
  ledger.setLimit(category, 0)
  push(`Removed ${getCategory(category).label} budget`, { undo: () => ledger.setLimit(category, before) })
}

function applySuggestions() {
  const previous = { ...ledger.limits }
  const n = suggestionCount.value
  ledger.setLimits({ ...ledger.limits, ...suggestions.value })
  push(`Added ${n} suggested budget${n === 1 ? '' : 's'} from your last three months`, { undo: () => ledger.setLimits(previous) })
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Budgets</h1>
      <MonthNav />
    </header>

    <section v-if="status.rows.length" class="card p-5" aria-labelledby="budget-total-title">
      <h2 id="budget-total-title" class="eyebrow">All budgets · {{ monthLabel(key) }}</h2>
      <div class="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <p class="num text-3xl font-semibold tracking-tight" data-testid="budget-total">{{ money(status.spent) }} <span class="text-lg font-normal text-muted">of {{ money(status.limit) }}</span></p>
        <p class="num text-sm" :class="status.remaining < 0 ? 'font-medium text-bad' : 'text-muted'">{{ status.remaining >= 0 ? `${money(status.remaining)} left` : `${money(-status.remaining)} over` }}</p>
      </div>
      <div class="mt-3 h-2.5 overflow-hidden rounded-full bg-sunken" role="progressbar" :aria-valuenow="Math.min(100, Math.round(status.pct * 100))" aria-valuemin="0" aria-valuemax="100" aria-label="All budgets used">
        <div class="h-full rounded-full transition-[width] duration-500" :class="status.pct >= 1 ? 'bg-bad' : status.pct >= 0.8 ? 'bg-warn' : 'bg-brand'" :style="{ width: `${Math.min(100, status.pct * 100)}%` }" />
      </div>
      <p v-if="status.unbudgeted" class="mt-3 text-xs text-muted">Plus {{ money(status.unbudgeted) }} spent in categories without a budget.</p>
    </section>

    <section v-if="suggestionCount" class="card flex flex-wrap items-center gap-3 border-brand/30 bg-brand-soft p-4" aria-label="Suggested budgets">
      <AppIcon name="sparkle" class="text-brand" />
      <p class="min-w-0 flex-1 text-sm"><strong class="font-semibold">{{ suggestionCount }} budget{{ suggestionCount === 1 ? '' : 's' }} suggested</strong> from your average spending over the last three months, with a small cushion.</p>
      <button type="button" class="btn btn-primary" @click="applySuggestions">Add suggested budgets</button>
    </section>

    <EmptyState v-if="!status.rows.length" icon="target" title="No budgets yet" text="Set a monthly limit for a category and this page will track your pace against it.">
      <button v-if="suggestionCount" type="button" class="btn btn-primary" @click="applySuggestions">Suggest from my history</button>
    </EmptyState>

    <ul v-else class="grid gap-4 md:grid-cols-2">
      <BudgetRow v-for="r in status.rows" :key="r.category" :row="r" :currency="currency" @save="save" @remove="remove" />
    </ul>

    <section v-if="available.length" class="card p-4 sm:p-5" aria-labelledby="add-budget-title">
      <h2 id="add-budget-title" class="mb-3 text-sm font-semibold">Add a budget</h2>
      <form class="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" novalidate @submit.prevent="addBudget">
        <div>
          <label class="label" for="new-budget-cat">Category</label>
          <select id="new-budget-cat" v-model="newCategory" class="field">
            <option v-for="c in available" :key="c.id" :value="c.id">{{ c.label }}</option>
          </select>
        </div>
        <div>
          <label class="label" for="new-budget-amount">Monthly limit ({{ currencySymbol(currency) }})</label>
          <input id="new-budget-amount" v-model="newAmount" class="field num" type="text" inputmode="decimal" autocomplete="off" placeholder="5,000" :aria-invalid="addError ? 'true' : 'false'" />
        </div>
        <button type="submit" class="btn btn-primary">Add budget</button>
      </form>
      <p v-if="addError" class="mt-2 text-xs text-bad" role="alert">{{ addError }}</p>
    </section>
  </div>
</template>
