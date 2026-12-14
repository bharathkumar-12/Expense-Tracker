<script setup>
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useConfirm } from '@/composables/useConfirm.js'
import { useToast } from '@/composables/useToast.js'
import { buildBackup, importCsv, parseBackup, transactionsToCsv } from '@/lib/backup.js'
import { CURRENCIES } from '@/lib/money.js'
import { todayISO } from '@/lib/dates.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'

const ledger = useLedgerStore()
const settings = useSettingsStore()
const { push } = useToast()
const { confirm } = useConfirm()

const MAX_FILE = 5 * 1024 * 1024
const jsonInput = ref(null)
const csvInput = ref(null)
const report = ref(null)

const THEMES = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']]
const count = computed(() => ledger.transactions.length)

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exportJson() {
  download(`expense-tracker-backup-${todayISO()}.json`, JSON.stringify(buildBackup({ transactions: ledger.transactions, limits: ledger.limits, currency: settings.currency }), null, 2), 'application/json')
  push('Backup downloaded')
}
function exportCsv() {
  download(`transactions-${todayISO()}.csv`, transactionsToCsv(ledger.sorted), 'text/csv;charset=utf-8')
  push('CSV downloaded')
}

async function readFile(file) {
  if (!file) return null
  if (file.size > MAX_FILE) {
    report.value = { tone: 'bad', text: 'That file is larger than 5 MB, which is more than this app can import.' }
    return null
  }
  return file.text()
}

async function restoreJson(e) {
  const file = e.target.files[0]
  e.target.value = ''
  const text = await readFile(file)
  if (text == null) return
  const r = parseBackup(text)
  if (r.error) {
    report.value = { tone: 'bad', text: r.error }
    return
  }
  const ok = await confirm({
    title: 'Replace your data with this backup?',
    message: `This replaces your ${count.value} current transaction${count.value === 1 ? '' : 's'} with ${r.transactions.length} from the file${r.skipped ? ` (${r.skipped} unreadable record${r.skipped === 1 ? '' : 's'} skipped)` : ''}. Export a backup first if you might want them back.`,
    confirmLabel: 'Replace my data',
    danger: true,
  })
  if (!ok) return
  ledger.replaceAll({ transactions: r.transactions, limits: r.limits })
  if (r.currency) settings.currency = r.currency
  report.value = { tone: 'ok', text: `Restored ${r.transactions.length} transactions and ${Object.keys(r.limits).length} budgets.` }
}

async function importFromCsv(e) {
  const file = e.target.files[0]
  e.target.value = ''
  const text = await readFile(file)
  if (text == null) return
  const r = importCsv(text)
  if (r.error) {
    report.value = { tone: 'bad', text: r.error }
    return
  }
  const { added, duplicates } = ledger.merge(r.transactions)
  const parts = [`Imported ${added} transaction${added === 1 ? '' : 's'}.`]
  if (duplicates) parts.push(`${duplicates} already existed.`)
  if (r.skipped.length) parts.push(`${r.skipped.length} row${r.skipped.length === 1 ? '' : 's'} skipped (${r.skipped.slice(0, 3).map((s) => `line ${s.line}: ${s.reason}`).join('; ')}${r.skipped.length > 3 ? '; …' : ''}).`)
  report.value = { tone: added ? 'ok' : 'warn', text: parts.join(' ') }
}

async function erase() {
  const ok = await confirm({ title: 'Erase all data?', message: `This permanently deletes ${count.value} transaction${count.value === 1 ? '' : 's'} and all budgets from this browser. It cannot be undone.`, confirmLabel: 'Erase everything', danger: true })
  if (!ok) return
  ledger.eraseAll()
  report.value = { tone: 'ok', text: 'All data erased. The app is now empty.' }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-5">
    <h1 class="text-2xl font-semibold tracking-tight">Settings</h1>

    <section class="card p-5" aria-labelledby="appearance-title">
      <h2 id="appearance-title" class="text-sm font-semibold">Appearance</h2>
      <fieldset class="mt-3">
        <legend class="label">Theme</legend>
        <div class="grid max-w-md grid-cols-3 gap-1 rounded-xl border border-line bg-sunken p-1" role="radiogroup">
          <label v-for="t in THEMES" :key="t[0]" class="flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand" :class="settings.theme === t[0] ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'">
            <input v-model="settings.theme" type="radio" class="sr-only" name="theme" :value="t[0]" />
            <AppIcon :name="t[2]" :size="16" />{{ t[1] }}
          </label>
        </div>
      </fieldset>
      <div class="mt-4 max-w-md">
        <label class="label" for="currency">Currency</label>
        <select id="currency" v-model="settings.currency" class="field">
          <option v-for="(c, code) in CURRENCIES" :key="code" :value="code">{{ c.label }}</option>
        </select>
        <p class="mt-1 text-xs text-muted">Changes how amounts are shown. Existing amounts are not converted.</p>
      </div>
    </section>

    <section class="card p-5" aria-labelledby="data-title">
      <h2 id="data-title" class="text-sm font-semibold">Your data</h2>
      <p class="mt-1 text-sm text-muted">Everything is stored in this browser only. {{ count }} transaction{{ count === 1 ? '' : 's' }} saved. Export a backup before clearing your browser data or switching devices.</p>
      <p v-if="!ledger.storageOk" class="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad" role="alert">Your browser is blocking storage, so changes will be lost when you close this tab. Export a backup to keep them.</p>

      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <div class="rounded-xl border border-line p-4">
          <h3 class="text-sm font-semibold">Backup (JSON)</h3>
          <p class="mt-1 text-xs text-muted">Transactions, budgets and currency in one file.</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="btn" :disabled="!count" @click="exportJson"><AppIcon name="download" :size="16" />Export</button>
            <button type="button" class="btn" @click="jsonInput.click()"><AppIcon name="upload" :size="16" />Restore…</button>
            <input ref="jsonInput" type="file" accept="application/json,.json" class="sr-only" tabindex="-1" aria-label="Choose a JSON backup to restore" @change="restoreJson" />
          </div>
        </div>
        <div class="rounded-xl border border-line p-4">
          <h3 class="text-sm font-semibold">Spreadsheet (CSV)</h3>
          <p class="mt-1 text-xs text-muted">Needs Date and Amount columns. Duplicates are skipped.</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="btn" :disabled="!count" @click="exportCsv"><AppIcon name="download" :size="16" />Export</button>
            <button type="button" class="btn" @click="csvInput.click()"><AppIcon name="upload" :size="16" />Import…</button>
            <input ref="csvInput" type="file" accept=".csv,text/csv" class="sr-only" tabindex="-1" aria-label="Choose a CSV file to import" @change="importFromCsv" />
          </div>
        </div>
      </div>

      <p v-if="report" class="mt-4 rounded-lg px-3 py-2 text-sm" :class="{ 'bg-ok-soft text-ok': report.tone === 'ok', 'bg-warn-soft text-warn': report.tone === 'warn', 'bg-bad-soft text-bad': report.tone === 'bad' }" role="status" data-testid="import-report">{{ report.text }}</p>
    </section>

    <section class="card p-5" aria-labelledby="sample-title">
      <h2 id="sample-title" class="text-sm font-semibold">Sample data & reset</h2>
      <div class="mt-3 flex flex-wrap gap-2">
        <button v-if="!ledger.hasSample" type="button" class="btn" @click="ledger.loadSample(); push('Sample data added')">Add sample data</button>
        <button v-else type="button" class="btn" @click="ledger.clearSample(); push('Sample data cleared')">Clear sample data</button>
        <button type="button" class="btn btn-danger" :disabled="!count && !Object.keys(ledger.limits).length" @click="erase"><AppIcon name="trash" :size="16" />Erase all data</button>
      </div>
    </section>
  </div>
</template>
