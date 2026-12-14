import { onMounted, onScopeDispose, ref } from 'vue'
import { todayISO } from '@/lib/dates.js'

const today = ref(todayISO())

/** Today's date as a ref that rolls over if the tab stays open past midnight. */
export function useToday() {
  const refresh = () => {
    const now = todayISO()
    if (now !== today.value) today.value = now
  }
  onMounted(() => document.addEventListener('visibilitychange', refresh))
  onScopeDispose(() => document.removeEventListener('visibilitychange', refresh))
  return today
}
