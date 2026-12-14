<script setup>
import AppIcon from './AppIcon.vue'
import { useMonth } from '@/composables/useMonth.js'
import { monthLabel } from '@/lib/dates.js'

const { key, isCurrent, canPrev, canNext, prev, next, set, thisMonth } = useMonth()
</script>

<template>
  <div class="flex items-center gap-1" role="group" aria-label="Month">
    <button type="button" class="icon-btn border border-line bg-surface disabled:opacity-40" :disabled="!canPrev" aria-label="Previous month" @click="prev"><AppIcon name="chevron-left" /></button>
    <h2 class="min-w-[8.5rem] px-2 text-center text-sm font-semibold" aria-live="polite" data-testid="month-label">{{ monthLabel(key) }}</h2>
    <button type="button" class="icon-btn border border-line bg-surface disabled:opacity-40" :disabled="!canNext" aria-label="Next month" @click="next"><AppIcon name="chevron-right" /></button>
    <button v-if="!isCurrent" type="button" class="btn btn-ghost ml-1 !min-h-0 !px-2 !py-1 text-xs" @click="set(thisMonth)">Back to this month</button>
  </div>
</template>
