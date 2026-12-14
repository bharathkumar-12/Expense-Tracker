import { reactive } from 'vue'

export const confirmState = reactive({ open: false, title: '', message: '', confirmLabel: 'Confirm', danger: false, resolve: null })

/** Promise-based confirmation: `if (await confirm({ title, message })) …` */
export function useConfirm() {
  function confirm({ title, message, confirmLabel = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      Object.assign(confirmState, { open: true, title, message, confirmLabel, danger, resolve })
    })
  }
  function answer(value) {
    confirmState.open = false
    confirmState.resolve?.(value)
    confirmState.resolve = null
  }
  return { confirm, answer }
}
