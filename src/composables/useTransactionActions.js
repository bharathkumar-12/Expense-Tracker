import { fmtMoney } from '@/lib/money.js'
import { useLedgerStore } from '@/stores/ledger.js'
import { useSettingsStore } from '@/stores/settings.js'
import { useToast } from './useToast.js'

/** Delete with an Undo toast instead of a confirm dialog: faster and safer. */
export function useTransactionActions() {
  const ledger = useLedgerStore()
  const settings = useSettingsStore()
  const { push } = useToast()

  function removeWithUndo(tx) {
    const removed = ledger.remove(tx.id)
    if (!removed) return
    push(`Deleted ${removed.note} (${fmtMoney(removed.amount, settings.currency)})`, { undo: () => ledger.restore(removed) })
  }
  return { removeWithUndo }
}
