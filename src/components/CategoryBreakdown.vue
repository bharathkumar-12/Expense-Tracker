<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import CategoryBadge from './CategoryBadge.vue'
import { getCategory } from '@/lib/categories.js'
import { fmtMoney } from '@/lib/money.js'

const props = defineProps({
  rows: { type: Array, required: true },
  limits: { type: Object, default: () => ({}) },
  currency: { type: String, required: true },
  month: { type: String, required: true },
  isCurrentMonth: { type: Boolean, default: true },
})

const pct = (share) => (share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`)
const query = computed(() => (props.isCurrentMonth ? {} : { m: props.month }))
</script>

<template>
  <div>
    <div class="flex h-3 overflow-hidden rounded-full bg-sunken" role="img" :aria-label="`Spending split across ${rows.length} categories`">
      <span v-for="r in rows" :key="r.category" class="h-full border-r-2 border-surface last:border-r-0" :style="{ width: `${r.share * 100}%`, backgroundColor: getCategory(r.category).color }" />
    </div>
    <ul class="mt-4 divide-y divide-line">
      <li v-for="r in rows" :key="r.category">
        <RouterLink :to="{ path: '/transactions', query: { ...query, cat: r.category } }" class="flex items-center gap-3 rounded-lg py-2 transition-colors hover:bg-sunken/60 focus-visible:ring-offset-0">
          <CategoryBadge :id="r.category" :size="32" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium">{{ getCategory(r.category).label }}</span>
            <span v-if="limits[r.category]" class="block text-xs text-muted">of {{ fmtMoney(limits[r.category], currency) }} budget</span>
          </span>
          <span class="num text-sm font-semibold">{{ fmtMoney(r.amount, currency) }}</span>
          <span class="num w-10 text-right text-xs text-muted">{{ pct(r.share) }}</span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
