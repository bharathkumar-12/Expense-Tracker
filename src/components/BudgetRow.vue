<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import CategoryBadge from './CategoryBadge.vue'
import { getCategory } from '@/lib/categories.js'
import { MAX_AMOUNT_MINOR, fmtMoney, parseAmountText, toMinor } from '@/lib/money.js'

const props = defineProps({
  row: { type: Object, required: true },
  currency: { type: String, required: true },
})
const emit = defineEmits(['save', 'remove'])

const STATUS = {
  ok: { label: 'On track', icon: 'check', cls: 'bg-ok-soft text-ok', bar: 'bg-ok' },
  warn: { label: 'Watch', icon: 'alert', cls: 'bg-warn-soft text-warn', bar: 'bg-warn' },
  over: { label: 'Over budget', icon: 'alert', cls: 'bg-bad-soft text-bad', bar: 'bg-bad' },
}
const st = computed(() => STATUS[props.row.status])
const label = computed(() => getCategory(props.row.category).label)
// Where this category usually stands by today, as a share of the limit (needs two months of history).
const usualPct = computed(() => (props.row.usual != null && props.row.usual > 0 ? Math.min(1, props.row.usual / props.row.limit) : null))
const money = (v) => fmtMoney(v, props.currency)

const editing = ref(false)
const draft = ref('')
const error = ref('')
const field = ref(null)

async function startEdit() {
  draft.value = String(props.row.limit / 100)
  error.value = ''
  editing.value = true
  await nextTick()
  field.value?.focus()
  field.value?.select()
}
function save() {
  const major = parseAmountText(draft.value)
  const minor = major == null ? null : toMinor(major)
  if (!minor || minor <= 0 || minor > MAX_AMOUNT_MINOR) {
    error.value = 'Enter an amount greater than zero.'
    return
  }
  emit('save', props.row.category, minor)
  editing.value = false
}
</script>

<template>
  <li class="card p-4">
    <div class="flex items-start gap-3">
      <CategoryBadge :id="row.category" />
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 class="text-sm font-semibold">{{ label }}</h3>
          <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium" :class="st.cls"><AppIcon :name="st.icon" :size="12" />{{ st.label }}</span>
        </div>
        <p class="num mt-0.5 text-sm">
          <span class="font-semibold">{{ money(row.spent) }}</span>
          <span class="text-muted"> of {{ money(row.limit) }}</span>
        </p>
      </div>
      <div class="flex shrink-0 items-center">
        <button type="button" class="icon-btn" :aria-label="`Edit ${label} budget`" @click="startEdit"><AppIcon name="pencil" :size="16" /></button>
        <button type="button" class="icon-btn hover:!text-bad" :aria-label="`Remove ${label} budget`" @click="emit('remove', row.category)"><AppIcon name="trash" :size="16" /></button>
      </div>
    </div>

    <div class="relative mt-3">
      <div class="h-2.5 overflow-hidden rounded-full bg-sunken" role="progressbar" :aria-valuenow="Math.min(100, Math.round(row.pct * 100))" aria-valuemin="0" aria-valuemax="100" :aria-label="`${label} budget used`">
        <div class="h-full origin-left rounded-full transition-[width] duration-500" :class="st.bar" :style="{ width: `${Math.min(100, row.pct * 100)}%` }" />
      </div>
      <span v-if="usualPct != null" class="absolute -top-1 w-0.5 rounded bg-ink/70" style="height: 1.125rem" :style="{ left: `${usualPct * 100}%` }" />
    </div>

    <p class="num mt-2 text-xs text-muted">
      <template v-if="row.remaining >= 0">{{ money(row.remaining) }} left</template>
      <template v-else><span class="font-medium text-bad">{{ money(-row.remaining) }} over</span></template>
      <template v-if="row.projected != null && row.projected > row.limit && row.status !== 'over'"> · on pace for {{ money(row.projected) }}</template>
      <template v-if="usualPct != null"> · tick marks your usual spend by today</template>
    </p>

    <form v-if="editing" class="mt-3 flex flex-wrap items-start gap-2 border-t border-line pt-3" novalidate @submit.prevent="save">
      <div class="min-w-[9rem] flex-1">
        <label class="label" :for="`limit-${row.category}`">Monthly budget</label>
        <input :id="`limit-${row.category}`" ref="field" v-model="draft" class="field num" type="text" inputmode="decimal" autocomplete="off" :aria-invalid="error ? 'true' : 'false'" />
        <p v-if="error" class="mt-1 text-xs text-bad" role="alert">{{ error }}</p>
      </div>
      <div class="flex gap-2 pt-5">
        <button type="submit" class="btn btn-primary">Save</button>
        <button type="button" class="btn" @click="editing = false">Cancel</button>
      </div>
    </form>
  </li>
</template>
