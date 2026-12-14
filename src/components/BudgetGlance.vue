<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { getCategory } from '@/lib/categories.js'
import { fmtMoney } from '@/lib/money.js'

const props = defineProps({
  status: { type: Object, required: true }, // budgetStatus()
  currency: { type: String, required: true },
  month: { type: String, required: true },
  isCurrentMonth: { type: Boolean, default: true },
})

const BAR = { ok: 'bg-ok', warn: 'bg-warn', over: 'bg-bad' }
const rows = computed(() => props.status.rows.slice(0, 4))
const money = (v) => fmtMoney(v, props.currency)
</script>

<template>
  <div>
    <div class="flex items-baseline justify-between">
      <h3 class="text-sm font-semibold">Budgets</h3>
      <RouterLink :to="{ path: '/budgets', query: isCurrentMonth ? {} : { m: month } }" class="-my-1 inline-flex min-h-7 items-center text-sm font-medium text-brand underline underline-offset-2">View all</RouterLink>
    </div>
    <p class="num mt-0.5 text-xs text-muted">{{ money(status.spent) }} of {{ money(status.limit) }} used</p>
    <ul class="mt-3 space-y-3">
      <li v-for="r in rows" :key="r.category">
        <div class="flex items-baseline justify-between gap-2 text-xs">
          <span class="truncate font-medium">{{ getCategory(r.category).label }}</span>
          <span class="num shrink-0 text-muted">{{ money(r.spent) }} / {{ money(r.limit) }}</span>
        </div>
        <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" :aria-valuenow="Math.min(100, Math.round(r.pct * 100))" aria-valuemin="0" aria-valuemax="100" :aria-label="`${getCategory(r.category).label} budget used`">
          <div class="h-full rounded-full" :class="BAR[r.status]" :style="{ width: `${Math.min(100, r.pct * 100)}%` }" />
        </div>
      </li>
    </ul>
  </div>
</template>
