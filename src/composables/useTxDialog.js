import { reactive } from 'vue'

/** Shared state for the add/edit transaction dialog, which lives once in App.vue. */
export const txDialog = reactive({ open: false, editing: null, draft: null })

export function useTxDialog() {
  return {
    openAdd: (draft = null) => Object.assign(txDialog, { open: true, editing: null, draft }),
    openEdit: (tx) => Object.assign(txDialog, { open: true, editing: tx, draft: null }),
    close: () => Object.assign(txDialog, { open: false }),
  }
}
