<script setup>
import { computed, ref } from 'vue'
import { useElementWidth } from '@/composables/useElementWidth.js'
import { fmtMoney } from '@/lib/money.js'
import { monthLabel } from '@/lib/dates.js'

const props = defineProps({
  pace: { type: Object, required: true }, // spendingPace() for the month shown
  previous: { type: Object, required: true }, // spendingPace() for the month before
  currency: { type: String, required: true },
  month: { type: String, required: true },
})

const { el, width } = useElementWidth(640)
const height = computed(() => (width.value < 480 ? 210 : 290))
const pad = computed(() => ({ l: width.value < 480 ? 40 : 48, r: 12, t: 14, b: 26 }))

/** Axis maximum as four "nice" steps (1, 2, 2.5, 5 × 10ⁿ). */
const scale = computed(() => {
  const top = Math.max(props.pace.projected ?? 0, props.previous.spent, props.pace.spent, 100) / 100
  const raw = top / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag) * 100
  return { step, max: step * 4 }
})

const total = computed(() => props.pace.totalDays)
const x = (day) => pad.value.l + ((day - 1) / Math.max(1, total.value - 1)) * (width.value - pad.value.l - pad.value.r)
const y = (v) => pad.value.t + (1 - v / scale.value.max) * (height.value - pad.value.t - pad.value.b)

const line = (days) => days.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)} ${y(d.cumulative).toFixed(1)}`).join(' ')
const currentPath = computed(() => line(props.pace.days))
const areaPath = computed(() => {
  const d = props.pace.days
  if (!d.length) return ''
  return `${line(d)} L${x(d[d.length - 1].day).toFixed(1)} ${y(0)} L${x(1).toFixed(1)} ${y(0)} Z`
})
const previousPath = computed(() => line(props.previous.days.filter((d) => d.day <= total.value)))
const last = computed(() => props.pace.days[props.pace.days.length - 1])
const showProjection = computed(() => props.pace.isCurrent && props.pace.projected != null && last.value && last.value.day < total.value)
const yTicks = computed(() => [0, 1, 2, 3, 4].map((i) => i * scale.value.step))
const xTicks = computed(() => [1, 8, 15, 22, total.value].filter((d, i, a) => a.indexOf(d) === i && (d === total.value || total.value - d >= 3)))

const hover = ref(null)
function onMove(e) {
  if (!props.pace.days.length) return
  const rect = e.currentTarget.getBoundingClientRect()
  const px = e.clientX - rect.left
  const day = Math.round(1 + ((px - pad.value.l) / (width.value - pad.value.l - pad.value.r)) * (total.value - 1))
  const clamped = Math.min(Math.max(day, 1), props.pace.days.length)
  hover.value = { day: clamped, now: props.pace.days[clamped - 1].cumulative, before: props.previous.days[Math.min(clamped, props.previous.days.length) - 1]?.cumulative ?? 0 }
}
const tipLeft = computed(() => (hover.value ? Math.min(Math.max(x(hover.value.day), 90), width.value - 90) : 0))

const money = (v) => fmtMoney(v, props.currency)
const compact = (v) => (v === 0 ? '0' : fmtMoney(v, props.currency, { compact: true }))
const summary = computed(() => {
  const p = props.pace
  if (!p.days.length) return 'No spending recorded yet this month.'
  const diff = p.spent - (props.previous.days[Math.min(p.elapsed, props.previous.days.length) - 1]?.cumulative ?? 0)
  const vs = props.previous.spent > 0 ? `, ${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than at this point last month` : ''
  return `${money(p.spent)} spent${p.isCurrent ? ` after ${p.elapsed} days` : ''}${vs}.${showProjection.value ? ` On pace for ${money(p.projected)} by month end.` : ''}`
})
</script>

<template>
  <div>
    <p class="text-sm text-muted" data-testid="pace-summary">{{ summary }}</p>
    <!-- The svg is absolutely positioned so its size never feeds back into the width we measure. -->
    <div ref="el" class="relative mt-3 w-full" :style="{ height: `${height}px` }">
      <svg :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="`Cumulative spending in ${monthLabel(month)}. ${summary}`" class="absolute inset-0 touch-pan-y select-none" @pointermove="onMove" @pointerleave="hover = null">
        <g class="text-muted" font-size="11">
          <template v-for="t in yTicks" :key="t">
            <line :x1="pad.l" :x2="width - pad.r" :y1="y(t)" :y2="y(t)" stroke="rgb(var(--line))" :stroke-dasharray="t === 0 ? '' : '2 4'" />
            <text :x="pad.l - 8" :y="y(t) + 4" text-anchor="end" fill="currentColor">{{ compact(t) }}</text>
          </template>
          <text v-for="d in xTicks" :key="d" :x="x(d)" :y="height - 6" :text-anchor="d === 1 ? 'start' : d === total ? 'end' : 'middle'" fill="currentColor">{{ d }}</text>
        </g>

        <path v-if="previous.days.length" :d="previousPath" fill="none" stroke="rgb(var(--muted))" stroke-width="1.5" stroke-opacity="0.55" />
        <path v-if="areaPath" :d="areaPath" fill="rgb(var(--brand))" fill-opacity="0.1" />
        <path v-if="currentPath" :d="currentPath" fill="none" stroke="rgb(var(--brand))" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        <template v-if="showProjection">
          <line :x1="x(last.day)" :y1="y(last.cumulative)" :x2="x(total)" :y2="y(pace.projected)" stroke="rgb(var(--brand))" stroke-width="2" stroke-dasharray="3 5" stroke-linecap="round" />
          <circle :cx="x(total)" :cy="y(pace.projected)" r="3.5" fill="rgb(var(--surface))" stroke="rgb(var(--brand))" stroke-width="2" />
        </template>
        <circle v-if="last" :cx="x(last.day)" :cy="y(last.cumulative)" r="4" fill="rgb(var(--brand))" stroke="rgb(var(--surface))" stroke-width="2" />

        <template v-if="hover">
          <line :x1="x(hover.day)" :x2="x(hover.day)" :y1="pad.t" :y2="height - pad.b" stroke="rgb(var(--ink))" stroke-opacity="0.25" />
          <circle :cx="x(hover.day)" :cy="y(hover.now)" r="4.5" fill="rgb(var(--brand))" stroke="rgb(var(--surface))" stroke-width="2" />
        </template>
      </svg>
      <div v-if="hover" class="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-pop" :style="{ left: `${tipLeft}px` }">
        <p class="font-semibold">Day {{ hover.day }} · <span class="num">{{ money(hover.now) }}</span></p>
        <p class="text-muted">Last month <span class="num">{{ money(hover.before) }}</span></p>
      </div>
    </div>
    <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <span class="flex items-center gap-1.5"><span class="h-0.5 w-4 rounded bg-brand" />This month</span>
      <span class="flex items-center gap-1.5"><span class="h-0.5 w-4 rounded bg-muted/60" />Last month</span>
      <span v-if="showProjection" class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dotted border-brand" />Projected</span>
    </p>
  </div>
</template>
