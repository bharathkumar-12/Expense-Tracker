<script setup>
import { computed, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import CategoryBadge from './CategoryBadge.vue'
import { useToast } from '@/composables/useToast.js'
import { useToday } from '@/composables/useToday.js'
import { useTxDialog } from '@/composables/useTxDialog.js'
import { getCategory } from '@/lib/categories.js'
import { dayLabel } from '@/lib/dates.js'
import { fmtMoney } from '@/lib/money.js'
import { parseQuickEntry } from '@/lib/parser.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'

const ledger = useLedgerStore()
const settings = useSettingsStore()
const today = useToday()
const { push } = useToast()
const { openAdd } = useTxDialog()

const input = ref(null)
const text = ref('')
const attempted = ref(false)
const parsed = computed(() => parseQuickEntry(text.value, { today: today.value }))
const ready = computed(() => !parsed.value.empty && !parsed.value.issues.length)
const EXAMPLES = ['Coffee 180', 'Uber 340 yesterday', 'Salary 85k 1 dec']

function submit() {
  const p = parsed.value
  if (!ready.value) {
    attempted.value = true
    return
  }
  const tx = ledger.add({ type: p.type, amount: p.amountMinor, category: p.category, note: p.note, date: p.date })
  if (!tx) {
    attempted.value = true
    return
  }
  push(`Added ${tx.note} (${fmtMoney(tx.type === 'income' ? tx.amount : -tx.amount, settings.currency, { sign: true })})`, { undo: () => ledger.remove(tx.id) })
  text.value = ''
  attempted.value = false
  input.value?.focus()
}

function editDetails() {
  const p = parsed.value
  if (p.empty) return openAdd()
  openAdd({ type: p.type, amount: p.amountMinor, category: p.category, note: p.note, date: p.date })
  text.value = ''
  attempted.value = false
}

function tryExample(example) {
  text.value = example
  input.value?.focus()
}
</script>

<template>
  <section class="card p-4 sm:p-5" aria-labelledby="quick-add-title">
    <div class="flex items-center gap-2">
      <AppIcon name="sparkle" class="text-brand" />
      <h2 id="quick-add-title" class="text-sm font-semibold">Quick add</h2>
      <span class="text-xs text-muted">Type it the way you'd say it</span>
    </div>

    <form class="mt-3 flex gap-2" @submit.prevent="submit">
      <label class="sr-only" for="quick-add-input">Describe a transaction</label>
      <input
        id="quick-add-input"
        ref="input"
        v-model="text"
        class="field flex-1"
        type="text"
        autocomplete="off"
        spellcheck="false"
        placeholder="Lunch 250 yesterday · +85k salary 1 dec"
        :aria-invalid="attempted && !ready ? 'true' : 'false'"
        aria-describedby="quick-add-preview"
        maxlength="160"
      />
      <button type="submit" class="btn btn-primary">Add</button>
    </form>

    <div id="quick-add-preview" class="mt-3 min-h-[2rem]" aria-live="polite">
      <template v-if="parsed.empty">
        <p class="flex flex-wrap items-center gap-2 text-xs text-muted">
          Try
          <button v-for="e in EXAMPLES" :key="e" type="button" class="chip min-h-7 hover:bg-brand-soft hover:text-ink" @click="tryExample(e)">{{ e }}</button>
        </p>
      </template>
      <template v-else>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <CategoryBadge :id="parsed.category" :size="28" />
          <span class="font-medium">{{ parsed.note }}</span>
          <span class="chip" :class="parsed.type === 'income' ? '!border-ok/40 !bg-ok-soft !text-ok' : ''">{{ parsed.type === 'income' ? 'Income' : 'Expense' }}</span>
          <span class="chip">{{ getCategory(parsed.category).label }}</span>
          <span v-if="parsed.amountMinor" class="num font-semibold">{{ fmtMoney(parsed.amountMinor, settings.currency) }}</span>
          <span class="chip"><AppIcon name="calendar" :size="12" />{{ dayLabel(parsed.date, today) }}</span>
          <button type="button" class="ml-auto inline-flex min-h-7 items-center text-xs font-medium text-brand underline underline-offset-2" @click="editDetails">Edit details</button>
        </div>
        <p v-if="parsed.issues.length" class="mt-2 text-xs" :class="attempted ? 'text-bad' : 'text-muted'">
          {{ parsed.issues[0] === 'No amount found' ? 'Add an amount, for example “lunch 250”.' : parsed.issues[0] }}
        </p>
      </template>
    </div>
  </section>
</template>
