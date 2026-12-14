import { reactive } from 'vue'

export const toasts = reactive([])
let n = 0

/** Show a short message; pass `undo` to offer an Undo button. */
export function useToast() {
  function push(message, { undo, timeout = 6000, tone = 'neutral' } = {}) {
    const id = ++n
    toasts.push({ id, message, undo, tone })
    setTimeout(() => dismiss(id), timeout)
    return id
  }
  function dismiss(id) {
    const i = toasts.findIndex((t) => t.id === id)
    if (i >= 0) toasts.splice(i, 1)
  }
  return { push, dismiss }
}
