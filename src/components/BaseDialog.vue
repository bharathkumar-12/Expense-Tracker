<script>
let counter = 0
</script>

<script setup>
import { nextTick, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  description: { type: String, default: '' },
})
const emit = defineEmits(['close'])
const dialog = ref(null)
const uid = `dlg-${++counter}`

watch(
  () => props.open,
  async (isOpen) => {
    await nextTick()
    const el = dialog.value
    if (!el) return
    if (isOpen && !el.open) el.showModal()
    if (!isOpen && el.open) el.close()
  },
  { immediate: true },
)

function onBackdrop(e) {
  if (e.target === dialog.value) emit('close')
}
</script>

<template>
  <dialog ref="dialog" class="m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-pop" :aria-labelledby="uid" @cancel.prevent="emit('close')" @click="onBackdrop">
    <div v-if="open" class="flex max-h-[88vh] flex-col">
      <header class="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 :id="uid" class="text-base font-semibold">{{ title }}</h2>
          <p v-if="description" class="mt-0.5 text-sm text-muted">{{ description }}</p>
        </div>
        <button type="button" class="icon-btn -mr-2 -mt-1" aria-label="Close dialog" @click="emit('close')"><AppIcon name="x" /></button>
      </header>
      <div class="overflow-y-auto px-5 py-4"><slot /></div>
    </div>
  </dialog>
</template>
