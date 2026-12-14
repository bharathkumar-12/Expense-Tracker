<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 18 },
})

// 24×24 stroke icons. "|" separates sub-paths.
const ICONS = {
  // interface
  overview: 'M4 4h6.5v6.5H4z|M13.5 4H20v6.5h-6.5z|M4 13.5h6.5V20H4z|M13.5 13.5H20V20h-6.5z',
  list: 'M9 6h11|M9 12h11|M9 18h11|M4.5 6h.01|M4.5 12h.01|M4.5 18h.01',
  target: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z|M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M12 12h.01',
  settings: 'M4 7h9|M17 7h3|M4 17h3|M11 17h9|M15 4.5v5|M9 14.5v5',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M12 2.5v2|M12 19.5v2|M2.5 12h2|M19.5 12h2|M5.2 5.2l1.4 1.4|M17.4 17.4l1.4 1.4|M5.2 18.8l1.4-1.4|M17.4 6.6l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  monitor: 'M3 5h18v11.5H3z|M8 20.5h8|M12 16.5v4',
  x: 'M6 6l12 12|M18 6L6 18',
  plus: 'M12 5v14|M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4',
  pencil: 'M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z|M14.5 6.5l3 3',
  trash: 'M5 7h14|M9 7V4.5h6V7|M7 7l1 13h8l1-13|M10 11v6|M14 11v6',
  download: 'M12 4v11|M7.5 10.5L12 15l4.5-4.5|M5 20h14',
  upload: 'M12 16V5|M7.5 9.5L12 5l4.5 4.5|M5 20h14',
  'chevron-left': 'M15 5l-7 7 7 7',
  'chevron-right': 'M9 5l7 7-7 7',
  'chevron-down': 'M5 9l7 7 7-7',
  alert: 'M12 4l9 16H3z|M12 10v4|M12 17.3v.2',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z|M12 11v5|M12 7.8v.2',
  'arrow-up': 'M12 19V5|M6 11l6-6 6 6',
  'arrow-down': 'M12 5v14|M6 13l6 6 6-6',
  calendar: 'M5 6h14v14H5z|M5 10.5h14|M9 4v4|M15 4v4',
  logo: 'M5 7h14|M5 12h14|M5 17h8|M18 17h.01',
  // categories
  utensils: 'M6 3v6a2 2 0 0 0 4 0V3|M8 11v10|M17 21V3c-2.2 1.2-3 4-3 7h3',
  basket: 'M4 10h16l-1.6 9a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z|M8.5 10L12 4|M15.5 10L12 4',
  car: 'M5 16v-4l1.6-4.4A1.5 1.5 0 0 1 8 6.6h8a1.5 1.5 0 0 1 1.4 1L19 12v4|M3.5 12h17|M5 16v2.5|M19 16v2.5|M7.5 14.5h.01|M16.5 14.5h.01',
  home: 'M4 11l8-7 8 7|M6 9.5V20h12V9.5|M10 20v-5h4v5',
  bolt: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  heart: 'M12 20s-7.5-4.6-7.5-10a4.2 4.2 0 0 1 7.5-2.4A4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  bag: 'M5.5 8h13l1 12h-15z|M9 8V6.5a3 3 0 0 1 6 0V8',
  film: 'M4 5h16v14H4z|M8 5v14|M16 5v14|M4 9.5h4|M4 14.5h4|M16 9.5h4|M16 14.5h4',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h11|M15 3l3 3-3 3|M20 13v2a3 3 0 0 1-3 3H6|M9 21l-3-3 3-3',
  plane: 'M21 4L3 11l7 3 3 7z|M10 14L21 4',
  book: 'M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z|M5 17a3 3 0 0 1 3-3h10',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z|M19 16v4|M17 18h4',
  tag: 'M3.5 12.5v-8h8l9 9-8 8z|M8 8.5h.01',
  briefcase: 'M4 8h16v11H4z|M9 8V5.5h6V8|M4 13h16',
  laptop: 'M5.5 6h13v9h-13z|M3 18.5h18',
  trend: 'M4 17l5-5 4 3.5L20 8|M15 8h5v5',
  gift: 'M4 11h16v9H4z|M3 8h18v3H3z|M12 8v12|M12 8c-2.5 0-4-1-4-2.5S9 3 10.5 3C12 3 12 5.5 12 8z|M12 8c2.5 0 4-1 4-2.5S15 3 13.5 3C12 3 12 5.5 12 8z',
  undo: 'M9 14L4 9l5-5|M4 9h10a6 6 0 0 1 0 12h-3',
  coins: 'M12 4c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3z|M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7|M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
}

const paths = computed(() => (ICONS[props.name] || ICONS.tag).split('|'))
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="shrink-0">
    <path v-for="d in paths" :key="d" :d="d" />
  </svg>
</template>
