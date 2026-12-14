<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import CashflowBars from '@/components/CashflowBars.vue'
import BudgetGlance from '@/components/BudgetGlance.vue'
import CategoryBadge from '@/components/CategoryBadge.vue'
import CategoryBreakdown from '@/components/CategoryBreakdown.vue'
import EmptyState from '@/components/EmptyState.vue'
import InsightList from '@/components/InsightList.vue'
import MonthNav from '@/components/MonthNav.vue'
import PaceChart from '@/components/PaceChart.vue'
import QuickAdd from '@/components/QuickAdd.vue'
import TransactionRow from '@/components/TransactionRow.vue'
import { useMonth } from '@/composables/useMonth.js'
import { useTransactionActions } from '@/composables/useTransactionActions.js'
import { useTxDialog } from '@/composables/useTxDialog.js'
import { addMonths, dayLabel, fromISO, monthLabel } from '@/lib/dates.js'
import { buildInsights } from '@/lib/insights.js'
import { budgetStatus, categoryTotals, inMonth, monthTotals, monthlySeries, sortTransactions, spendingPace } from '@/lib/ledger.js'
import { fmtMoney } from '@/lib/money.js'
import { detectRecurring } from '@/lib/recurring.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'

const ledger = useLedgerStore()
const settings = useSettingsStore()
const { openAdd, openEdit } = useTxDialog()
const { removeWithUndo } = useTransactionActions()
const { key, today, thisMonth, isCurrent, set } = useMonth()

const currency = computed(() => settings.currency)
const tx = computed(() => ledger.transactions)
const prevKey = computed(() => addMonths(key.value, -1))
const totals = computed(() => monthTotals(tx.value, key.value))
const pace = computed(() => spendingPace(tx.value, key.value, today.value))
const prevPace = computed(() => spendingPace(tx.value, prevKey.value, today.value))
const categories = computed(() => categoryTotals(tx.value, key.value))
const series = computed(() => monthlySeries(tx.value, thisMonth.value, 6))
const budget = computed(() => budgetStatus({ limits: ledger.limits, tx: tx.value, key: key.value, today: today.value }))
const insights = computed(() => buildInsights({ tx: tx.value, limits: ledger.limits, key: key.value, today: today.value, currency: currency.value }))
const recent = computed(() => sortTransactions(inMonth(tx.value, key.value)).slice(0, 6))
const upcoming = computed(() => detectRecurring(tx.value, today.value).slice(0, 4))

// Spending compared with the same point in the previous month, so a half-finished month isn't judged against a full one.
const spendDelta = computed(() => {
  const before = isCurrent.value ? prevPace.value.days[Math.min(pace.value.elapsed, prevPace.value.days.length) - 1]?.cumulative ?? 0 : prevPace.value.spent
  if (!before || !totals.value.expense) return null
  const diff = totals.value.expense - before
  return { pct: Math.round(Math.abs(diff / before) * 100), up: diff > 0, same: Math.abs(diff / before) < 0.005 }
})

const savingsText = computed(() => (totals.value.savingsRate == null ? '–' : `${Math.round(totals.value.savingsRate * 100)}%`))
const daysUntil = (iso) => Math.round((fromISO(iso) - fromISO(today.value)) / 86_400_000)
const dueText = (iso) => {
  const d = daysUntil(iso)
  return d <= 0 ? 'Due today' : d === 1 ? 'Tomorrow' : d < 8 ? `In ${d} days` : dayLabel(iso, today.value)
}
const money = (v, opts) => fmtMoney(v, currency.value, opts)
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Overview</h1>
      <MonthNav />
    </header>

    <QuickAdd />

    <section v-if="!ledger.transactions.length" class="card">
      <EmptyState icon="list" title="Nothing here yet" text="Add your first transaction with Quick add above, or load some sample data to see how the charts, budgets and insights behave.">
        <button type="button" class="btn btn-primary" @click="openAdd()">Add a transaction</button>
        <button type="button" class="btn" @click="ledger.loadSample()">Load sample data</button>
      </EmptyState>
    </section>

    <template v-else>
      <section class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Month summary">
        <div class="card col-span-2 p-4 lg:col-span-1">
          <p class="eyebrow">Net · {{ monthLabel(key, { short: true }) }}</p>
          <p class="num mt-1 text-3xl font-semibold tracking-tight" :class="totals.net < 0 ? 'text-bad' : ''" data-testid="stat-net">{{ money(totals.net, { sign: true }) }}</p>
          <p class="mt-1 text-xs text-muted">{{ totals.count }} transaction{{ totals.count === 1 ? '' : 's' }}</p>
        </div>
        <div class="card p-4">
          <p class="eyebrow">Income</p>
          <p class="num mt-1 text-xl font-semibold text-ok" data-testid="stat-income">{{ money(totals.income) }}</p>
        </div>
        <div class="card p-4">
          <p class="eyebrow">Spent</p>
          <p class="num mt-1 text-xl font-semibold" data-testid="stat-spent">{{ money(totals.expense) }}</p>
          <p v-if="spendDelta" class="mt-1 text-xs text-muted">
            <template v-if="spendDelta.same">Same as {{ isCurrent ? 'this point' : '' }} last month</template>
            <template v-else>
              <span :class="spendDelta.up ? 'font-medium text-warn' : 'font-medium text-ok'">{{ spendDelta.up ? '↑' : '↓' }} {{ spendDelta.pct }}% {{ spendDelta.up ? 'more' : 'less' }}</span>
              than {{ isCurrent ? 'this point' : '' }} last month
            </template>
          </p>
        </div>
        <div class="card col-span-2 p-4 lg:col-span-1">
          <p class="eyebrow">Savings rate</p>
          <p class="num mt-1 text-xl font-semibold" data-testid="stat-savings">{{ savingsText }}</p>
          <p class="mt-1 text-xs text-muted">of income kept</p>
        </div>
      </section>

      <section v-if="!totals.count" class="card">
        <EmptyState icon="calendar" :title="`No transactions in ${monthLabel(key)}`" text="Nothing was recorded this month.">
          <button v-if="isCurrent" type="button" class="btn btn-primary" @click="openAdd()">Add a transaction</button>
          <button v-else type="button" class="btn" @click="set(thisMonth)">Back to this month</button>
        </EmptyState>
      </section>

      <template v-else>
        <div class="grid gap-5 lg:grid-cols-3">
          <section class="card min-w-0 p-4 sm:p-5 lg:col-span-2" aria-labelledby="pace-title">
            <h2 id="pace-title" class="mb-1 text-sm font-semibold">Spending pace</h2>
            <PaceChart :pace="pace" :previous="prevPace" :currency="currency" :month="key" />
          </section>
          <section class="card min-w-0 p-4 sm:p-5" aria-labelledby="insights-title">
            <h2 id="insights-title" class="mb-3 text-sm font-semibold">Insights</h2>
            <InsightList v-if="insights.length" :items="insights" />
            <p v-else class="text-sm text-muted">Insights appear once there is a little more history this month.</p>
            <div v-if="budget.rows.length" class="mt-5 border-t border-line pt-4">
              <BudgetGlance :status="budget" :currency="currency" :month="key" :is-current-month="isCurrent" />
            </div>
          </section>
        </div>

        <div class="grid gap-5 lg:grid-cols-2">
          <section class="card min-w-0 p-4 sm:p-5" aria-labelledby="cat-title">
            <h2 id="cat-title" class="mb-3 text-sm font-semibold">Where it went</h2>
            <CategoryBreakdown v-if="categories.length" :rows="categories" :limits="ledger.limits" :currency="currency" :month="key" :is-current-month="isCurrent" />
            <p v-else class="text-sm text-muted">No spending this month.</p>
          </section>
          <div class="grid min-w-0 content-start gap-5">
            <section class="card min-w-0 p-4 sm:p-5" aria-labelledby="flow-title">
              <h2 id="flow-title" class="mb-3 text-sm font-semibold">Last six months</h2>
              <CashflowBars :months="series" :selected="key" :currency="currency" @select="set" />
            </section>
            <section class="card min-w-0 p-4 sm:p-5" aria-labelledby="upcoming-title">
              <h2 id="upcoming-title" class="mb-3 text-sm font-semibold">Coming up</h2>
              <ul v-if="upcoming.length" class="space-y-3">
                <li v-for="u in upcoming" :key="u.note" class="flex items-center gap-3">
                  <CategoryBadge :id="u.category" :size="32" />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-sm font-medium">{{ u.note }}</span>
                    <span class="block text-xs text-muted">{{ dueText(u.nextDate) }}</span>
                  </span>
                  <span class="num text-sm font-semibold">{{ money(u.amount) }}</span>
                </li>
              </ul>
              <p v-else class="text-sm text-muted">Payments that repeat about monthly (rent, subscriptions, bills) show up here once they've happened three times.</p>
              <p v-if="upcoming.length" class="mt-3 flex items-center gap-1.5 text-xs text-muted"><AppIcon name="repeat" :size="12" />Spotted automatically from your history</p>
            </section>
          </div>
        </div>

        <section class="card min-w-0 p-4 sm:p-5" aria-labelledby="recent-title">
          <div class="mb-1 flex items-center justify-between">
            <h2 id="recent-title" class="text-sm font-semibold">Recent</h2>
            <RouterLink :to="{ path: '/transactions', query: isCurrent ? {} : { m: key } }" class="-my-1 inline-flex min-h-7 items-center text-sm font-medium text-brand underline underline-offset-2">View all</RouterLink>
          </div>
          <ul class="divide-y divide-line">
            <TransactionRow v-for="t in recent" :key="t.id" :tx="t" :currency="currency" :today="today" show-date @edit="openEdit" @remove="removeWithUndo" />
          </ul>
        </section>
      </template>
    </template>
  </div>
</template>
