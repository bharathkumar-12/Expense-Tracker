<script setup>
import BaseDialog from './BaseDialog.vue'
import { confirmState, useConfirm } from '@/composables/useConfirm.js'

const { answer } = useConfirm()
</script>

<template>
  <BaseDialog :open="confirmState.open" :title="confirmState.title" @close="answer(false)">
    <p class="text-sm text-muted">{{ confirmState.message }}</p>
    <div class="mt-5 flex justify-end gap-2">
      <button type="button" class="btn" @click="answer(false)">Cancel</button>
      <button type="button" class="btn" :class="confirmState.danger ? 'btn-danger' : 'btn-primary'" @click="answer(true)">{{ confirmState.confirmLabel }}</button>
    </div>
  </BaseDialog>
</template>
