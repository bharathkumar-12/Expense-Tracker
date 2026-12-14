<script setup>
import AppIcon from './AppIcon.vue'

defineProps({ items: { type: Array, required: true } })

const TONES = {
  bad: { icon: 'alert', cls: 'bg-bad-soft text-bad', label: 'Needs attention' },
  warn: { icon: 'alert', cls: 'bg-warn-soft text-warn', label: 'Watch' },
  good: { icon: 'check', cls: 'bg-ok-soft text-ok', label: 'Good news' },
  info: { icon: 'info', cls: 'bg-sunken text-muted', label: 'Note' },
}
</script>

<template>
  <ul class="space-y-3">
    <li v-for="i in items" :key="i.id" class="flex gap-3">
      <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" :class="TONES[i.tone].cls"><AppIcon :name="TONES[i.tone].icon" :size="15" /></span>
      <div class="min-w-0">
        <p class="text-sm font-medium"><span class="sr-only">{{ TONES[i.tone].label }}: </span>{{ i.title }}</p>
        <p class="text-sm text-muted">{{ i.detail }}</p>
      </div>
    </li>
  </ul>
</template>
