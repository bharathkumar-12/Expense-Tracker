<script setup>
import AppIcon from './AppIcon.vue'
defineProps({ icon: { type: String, default: 'list' }, title: { type: String, required: true }, text: { type: String, default: '' } })
</script>

<template>
  <div class="flex flex-col items-center px-4 py-10 text-center">
    <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand"><AppIcon :name="icon" :size="22" /></span>
    <h3 class="mt-4 text-base font-semibold">{{ title }}</h3>
    <p v-if="text" class="mt-1 max-w-sm text-sm text-muted">{{ text }}</p>
    <div class="mt-4 flex flex-wrap justify-center gap-2"><slot /></div>
  </div>
</template>
