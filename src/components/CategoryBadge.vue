<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { getCategory } from '@/lib/categories.js'

const props = defineProps({ id: { type: String, required: true }, size: { type: Number, default: 36 } })
const cat = computed(() => getCategory(props.id))
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center rounded-xl"
    :style="{ width: `${size}px`, height: `${size}px`, color: cat.color, backgroundColor: `color-mix(in srgb, ${cat.color} 16%, transparent)` }"
    aria-hidden="true"
  >
    <AppIcon :name="cat.icon" :size="Math.round(size * 0.5)" />
  </span>
</template>
