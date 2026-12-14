import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { addMonths, currentMonth, isValidMonth } from '@/lib/dates.js'
import { useToday } from './useToday.js'
import { useLedgerStore } from '@/stores/ledger.js'

/** The month being viewed, kept in the URL (?m=YYYY-MM) so views are linkable. */
export function useMonth() {
  const route = useRoute()
  const router = useRouter()
  const today = useToday()
  const ledger = useLedgerStore()

  const thisMonth = computed(() => today.value.slice(0, 7) || currentMonth())
  const key = computed(() => {
    const m = route.query.m
    return isValidMonth(m) && m <= thisMonth.value ? m : thisMonth.value
  })
  const canPrev = computed(() => (ledger.earliestMonth ? key.value > ledger.earliestMonth : false))
  const canNext = computed(() => key.value < thisMonth.value)
  const isCurrent = computed(() => key.value === thisMonth.value)

  function set(next) {
    const query = { ...route.query }
    if (next === thisMonth.value) delete query.m
    else query.m = next
    router.replace({ query })
  }
  const prev = () => canPrev.value && set(addMonths(key.value, -1))
  const next = () => canNext.value && set(addMonths(key.value, 1))

  return { key, today, thisMonth, isCurrent, canPrev, canNext, set, prev, next }
}
