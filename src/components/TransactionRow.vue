<script setup>
import AppIcon from './AppIcon.vue'
import CategoryBadge from './CategoryBadge.vue'
import { getCategory } from '@/lib/categories.js'
import { dayLabel } from '@/lib/dates.js'
import { fmtMoney } from '@/lib/money.js'

defineProps({
  tx: { type: Object, required: true },
  currency: { type: String, required: true },
  today: { type: String, default: '' },
  showDate: { type: Boolean, default: false },
  actions: { type: Boolean, default: true },
})
defineEmits(['edit', 'remove'])
</script>

<template>
  <li class="flex items-center gap-3 py-2.5">
    <CategoryBadge :id="tx.category" />
    <div class="min-w-0 flex-1">
      <p class="truncate text-sm font-medium">{{ tx.note }}</p>
      <p class="truncate text-xs text-muted">{{ getCategory(tx.category).label }}<template v-if="showDate"> · {{ dayLabel(tx.date, today) }}</template></p>
    </div>
    <p class="num shrink-0 text-sm font-semibold" :class="tx.type === 'income' ? 'text-ok' : ''">
      <span class="sr-only">{{ tx.type === 'income' ? 'Income' : 'Expense' }} </span>{{ fmtMoney(tx.type === 'income' ? tx.amount : -tx.amount, currency, { sign: tx.type === 'income' }) }}
    </p>
    <div v-if="actions" class="flex shrink-0 items-center">
      <button type="button" class="icon-btn" :aria-label="`Edit ${tx.note}`" @click="$emit('edit', tx)"><AppIcon name="pencil" :size="16" /></button>
      <button type="button" class="icon-btn hover:!text-bad" :aria-label="`Delete ${tx.note}`" @click="$emit('remove', tx)"><AppIcon name="trash" :size="16" /></button>
    </div>
  </li>
</template>
