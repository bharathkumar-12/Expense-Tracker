<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import SampleBanner from '@/components/SampleBanner.vue'
import ToastHost from '@/components/ToastHost.vue'
import TransactionDialog from '@/components/TransactionDialog.vue'
import { useTxDialog } from '@/composables/useTxDialog.js'
import { useSettingsStore } from '@/stores/settings.js'

const settings = useSettingsStore()
const { openAdd } = useTxDialog()

const NAV = [
  { to: '/', label: 'Overview', icon: 'overview' },
  { to: '/transactions', label: 'Transactions', icon: 'list' },
  { to: '/budgets', label: 'Budgets', icon: 'target' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

// "n" opens the add dialog, unless the user is typing somewhere.
function onKey(e) {
  if (e.key !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return
  const el = document.activeElement
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return
  if (document.querySelector('dialog[open]')) return
  e.preventDefault()
  openAdd()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <a href="#main" class="sr-only z-[70] rounded-lg bg-surface px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>

  <div class="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
    <!-- Desktop sidebar -->
    <aside class="no-print sticky top-0 hidden h-screen flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
      <div class="flex items-center gap-2.5 px-3">
        <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-ink"><AppIcon name="logo" :size="18" /></span>
        <span class="text-base font-semibold tracking-tight">Expense Tracker</span>
      </div>
      <button type="button" class="btn btn-primary mt-6 w-full" @click="openAdd()">
        <AppIcon name="plus" :size="16" />Add transaction <kbd class="ml-auto rounded bg-brand-ink/20 px-1.5 text-xs font-sans">N</kbd>
      </button>
      <nav class="mt-5 flex flex-col gap-1" aria-label="Main">
        <RouterLink v-for="n in NAV" :key="n.to" :to="n.to" class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-sunken hover:text-ink" active-class="" exact-active-class="!bg-brand-soft !text-ink">
          <AppIcon :name="n.icon" />{{ n.label }}
        </RouterLink>
      </nav>
      <button type="button" class="btn btn-ghost mt-auto justify-start text-muted" :aria-label="`Switch to ${settings.resolvedTheme === 'dark' ? 'light' : 'dark'} theme`" @click="settings.cycleTheme()">
        <AppIcon :name="settings.resolvedTheme === 'dark' ? 'sun' : 'moon'" />{{ settings.resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme' }}
      </button>
    </aside>

    <div class="min-w-0">
      <!-- Mobile top bar -->
      <header class="no-print sticky top-0 z-20 flex items-center justify-between border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur lg:hidden">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-ink"><AppIcon name="logo" :size="18" /></span>
          <span class="font-semibold tracking-tight">Expense Tracker</span>
        </div>
        <button type="button" class="icon-btn" :aria-label="`Switch to ${settings.resolvedTheme === 'dark' ? 'light' : 'dark'} theme`" @click="settings.cycleTheme()"><AppIcon :name="settings.resolvedTheme === 'dark' ? 'sun' : 'moon'" /></button>
      </header>

      <main id="main" class="mx-auto w-full max-w-6xl space-y-5 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8" tabindex="-1">
        <SampleBanner />
        <RouterView />
      </main>
    </div>
  </div>

  <!-- Mobile: add button and tab bar -->
  <button type="button" class="no-print btn btn-primary fixed bottom-[4.75rem] right-4 z-30 !h-12 !w-12 !rounded-full !p-0 shadow-pop lg:hidden" aria-label="Add transaction" @click="openAdd()"><AppIcon name="plus" :size="22" /></button>
  <nav class="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
    <RouterLink v-for="n in NAV" :key="n.to" :to="n.to" class="flex flex-col items-center gap-0.5 px-2 py-2 text-xs font-medium text-muted" active-class="" exact-active-class="!text-brand">
      <AppIcon :name="n.icon" :size="20" />{{ n.label }}
    </RouterLink>
  </nav>

  <TransactionDialog />
  <ConfirmDialog />
  <ToastHost />
</template>
