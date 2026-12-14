<script setup>
import { computed, reactive, ref, watch } from 'vue'
import BaseDialog from './BaseDialog.vue'
import { useToast } from '@/composables/useToast.js'
import { useToday } from '@/composables/useToday.js'
import { useTransactionActions } from '@/composables/useTransactionActions.js'
import { txDialog, useTxDialog } from '@/composables/useTxDialog.js'
import { categoriesFor, defaultCategory, guessCategory, isCategoryOf } from '@/lib/categories.js'
import { isValidISO } from '@/lib/dates.js'
import { MAX_AMOUNT_MINOR, currencySymbol, fmtMoney, parseAmountText, toMinor } from '@/lib/money.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'

const ledger = useLedgerStore()
const settings = useSettingsStore()
const today = useToday()
const { push } = useToast()
const { close } = useTxDialog()
const { removeWithUndo } = useTransactionActions()

const form = reactive({ type: 'expense', amount: '', category: 'other', date: '', note: '' })
const errors = reactive({ amount: '', date: '' })
const amountInput = ref(null)
// Until the user picks a category themselves, suggest one from the note as they type.
const categoryTouched = ref(false)
const editing = computed(() => txDialog.editing)
const categories = computed(() => categoriesFor(form.type))

watch(
  () => txDialog.open,
  (open) => {
    if (!open) return
    errors.amount = errors.date = ''
    categoryTouched.value = !!(txDialog.editing || txDialog.draft?.category)
    const src = txDialog.editing || txDialog.draft
    form.type = src?.type || 'expense'
    form.amount = src?.amount ? String(src.amount / 100) : ''
    form.category = src?.category && isCategoryOf(src.category, form.type) ? src.category : defaultCategory(form.type)
    form.date = src?.date || today.value
    form.note = src?.note || ''
  },
)

watch(
  () => form.note,
  (note) => {
    if (categoryTouched.value || !txDialog.open) return
    const guess = guessCategory(note, form.type)
    if (guess) form.category = guess
  },
)

function setType(type) {
  form.type = type
  if (!isCategoryOf(form.category, type)) form.category = defaultCategory(type)
}

function validate() {
  const major = parseAmountText(form.amount)
  const minor = major == null ? null : toMinor(major)
  errors.amount = minor == null ? 'Enter an amount, like 250 or 1,250.50.' : minor <= 0 ? 'Amount must be more than zero.' : minor > MAX_AMOUNT_MINOR ? 'That amount looks too large.' : ''
  errors.date = !isValidISO(form.date) ? 'Pick a valid date.' : form.date > today.value ? 'Date cannot be in the future.' : ''
  return errors.amount || errors.date ? null : minor
}

function submit() {
  const amount = validate()
  if (amount == null) {
    if (errors.amount) amountInput.value?.focus()
    return
  }
  const payload = { type: form.type, amount, category: form.category, date: form.date, note: form.note }
  if (editing.value) {
    const next = ledger.update(editing.value.id, payload)
    if (next) push(`Saved changes to ${next.note}`)
  } else {
    const tx = ledger.add(payload)
    if (tx) push(`Added ${tx.note} (${fmtMoney(tx.type === 'income' ? tx.amount : -tx.amount, settings.currency, { sign: true })})`, { undo: () => ledger.remove(tx.id) })
  }
  close()
}

function del() {
  removeWithUndo(editing.value)
  close()
}
</script>

<template>
  <BaseDialog :open="txDialog.open" :title="editing ? 'Edit transaction' : 'Add transaction'" @close="close">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <fieldset>
        <legend class="label">Type</legend>
        <div class="grid grid-cols-2 gap-1 rounded-xl border border-line bg-sunken p-1" role="radiogroup">
          <label v-for="t in [['expense', 'Expense'], ['income', 'Income']]" :key="t[0]" class="cursor-pointer rounded-lg px-3 py-1.5 text-center text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand" :class="form.type === t[0] ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'">
            <input type="radio" class="sr-only" name="tx-type" :value="t[0]" :checked="form.type === t[0]" @change="setType(t[0])" />
            {{ t[1] }}
          </label>
        </div>
      </fieldset>

      <div>
        <label class="label" for="tx-amount">Amount</label>
        <div class="relative">
          <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted" aria-hidden="true">{{ currencySymbol(settings.currency) }}</span>
          <input id="tx-amount" ref="amountInput" autofocus v-model="form.amount" class="field num !pl-8 text-base font-semibold" type="text" inputmode="decimal" autocomplete="off" placeholder="0" :aria-invalid="errors.amount ? 'true' : 'false'" :aria-describedby="errors.amount ? 'tx-amount-err' : undefined" />
        </div>
        <p v-if="errors.amount" id="tx-amount-err" class="mt-1 text-xs text-bad" role="alert">{{ errors.amount }}</p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="tx-category">Category</label>
          <select id="tx-category" v-model="form.category" class="field" @change="categoryTouched = true">
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.label }}</option>
          </select>
        </div>
        <div>
          <label class="label" for="tx-date">Date</label>
          <input id="tx-date" v-model="form.date" class="field" type="date" :max="today" :aria-invalid="errors.date ? 'true' : 'false'" :aria-describedby="errors.date ? 'tx-date-err' : undefined" />
          <p v-if="errors.date" id="tx-date-err" class="mt-1 text-xs text-bad" role="alert">{{ errors.date }}</p>
        </div>
      </div>

      <div>
        <label class="label" for="tx-note">Note <span class="font-normal">(optional)</span></label>
        <input id="tx-note" v-model="form.note" class="field" type="text" maxlength="120" autocomplete="off" placeholder="What was it for?" />
      </div>

      <div class="flex items-center justify-between gap-2 pt-1">
        <button v-if="editing" type="button" class="btn btn-danger" @click="del">Delete</button>
        <span v-else />
        <div class="flex gap-2">
          <button type="button" class="btn" @click="close">Cancel</button>
          <button type="submit" class="btn btn-primary">{{ editing ? 'Save changes' : 'Add transaction' }}</button>
        </div>
      </div>
    </form>
  </BaseDialog>
</template>
