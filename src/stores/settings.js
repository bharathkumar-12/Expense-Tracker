import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { CURRENCIES } from '@/lib/money.js'
import { load, save } from '@/lib/storage.js'

export const useSettingsStore = defineStore('settings', () => {
  const saved = load('settings', {})
  const theme = ref(['light', 'dark', 'system'].includes(saved.theme) ? saved.theme : 'system')
  const currency = ref(CURRENCIES[saved.currency] ? saved.currency : 'INR')

  const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
  const systemDark = ref(!!media?.matches)
  const onChange = (e) => (systemDark.value = e.matches)
  media?.addEventListener?.('change', onChange)
  onScopeDispose(() => media?.removeEventListener?.('change', onChange))

  const resolvedTheme = computed(() => (theme.value === 'system' ? (systemDark.value ? 'dark' : 'light') : theme.value))

  watch(
    resolvedTheme,
    (v) => {
      document.documentElement.classList.toggle('dark', v === 'dark')
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', v === 'dark' ? '#171513' : '#f7f4ee')
    },
    { immediate: true },
  )
  watch([theme, currency], () => save('settings', { theme: theme.value, currency: currency.value }))

  function cycleTheme() {
    theme.value = resolvedTheme.value === 'dark' ? 'light' : 'dark'
  }

  return { theme, currency, resolvedTheme, cycleTheme }
})
