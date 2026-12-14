<script setup>
import { computed } from 'vue'
import { fmtMoney } from '@/lib/money.js'

const props = defineProps({
  months: { type: Array, required: true },
  selected: { type: String, required: true },
  currency: { type: String, required: true },
})
defineEmits(['select'])

const max = computed(() => Math.max(1, ...props.months.flatMap((m) => [m.income, m.expense])))
const h = (v) => `${Math.max(v > 0 ? 3 : 0, (v / max.value) * 100)}%`
</script>

<template>
  <div>
    <div class="flex h-40 items-end gap-2 sm:gap-3">
      <button
        v-for="m in months"
        :key="m.key"
        type="button"
        class="group flex h-full flex-1 flex-col justify-end gap-1.5 rounded-lg px-1 pb-1 pt-2 transition-colors hover:bg-sunken"
        :class="m.key === selected ? 'bg-sunken' : ''"
        :aria-pressed="m.key === selected"
        :aria-label="`${m.label}: income ${fmtMoney(m.income, currency)}, spent ${fmtMoney(m.expense, currency)}`"
        @click="$emit('select', m.key)"
      >
        <span class="flex h-full items-end justify-center gap-1">
          <span class="w-3 origin-bottom rounded-t bg-ok/80 sm:w-4" :style="{ height: h(m.income) }" />
          <span class="w-3 origin-bottom rounded-t bg-brand sm:w-4" :style="{ height: h(m.expense) }" />
        </span>
        <span class="text-center text-xs" :class="m.key === selected ? 'font-semibold text-ink' : 'text-muted'" aria-hidden="true">{{ m.label }}</span>
      </button>
    </div>
    <p class="mt-3 flex items-center gap-4 text-xs text-muted">
      <span class="flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-ok/80" />Income</span>
      <span class="flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-brand" />Spent</span>
    </p>
  </div>
</template>
