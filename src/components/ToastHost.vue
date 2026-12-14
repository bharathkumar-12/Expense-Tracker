<script setup>
import { toasts, useToast } from '@/composables/useToast.js'
const { dismiss } = useToast()

function undo(t) {
  t.undo?.()
  dismiss(t.id)
}
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-36 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" role="status" aria-live="polite">
    <div v-for="t in toasts" :key="t.id" class="rise pointer-events-auto flex max-w-full items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-canvas shadow-pop">
      <span class="min-w-0 break-words">{{ t.message }}</span>
      <button v-if="t.undo" type="button" class="shrink-0 font-semibold underline underline-offset-2" @click="undo(t)">Undo</button>
      <button v-else type="button" class="shrink-0 opacity-70 hover:opacity-100" aria-label="Dismiss" @click="dismiss(t.id)">✕</button>
    </div>
  </div>
</template>
