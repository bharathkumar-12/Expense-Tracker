<script setup>
import AppIcon from './AppIcon.vue'
import { useToast } from '@/composables/useToast.js'
import { useLedgerStore } from '@/stores/ledger.js'

const ledger = useLedgerStore()
const { push } = useToast()

function clear() {
  ledger.clearSample()
  push('Sample data cleared. Anything you added yourself was kept.')
}
</script>

<template>
  <div v-if="ledger.hasSample" class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-brand-soft px-4 py-2.5 text-sm" role="note">
    <AppIcon name="info" :size="16" class="text-brand" />
    <p class="min-w-[14rem] flex-1"><strong class="font-semibold">Sample data.</strong> Six months of made-up transactions so you can explore. Nothing leaves your browser.</p>
    <button type="button" class="btn !min-h-0 !py-1 text-xs" @click="clear">Clear sample data</button>
  </div>
</template>
