import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Track an element's pixel width so SVG charts can render at true size (crisp text). */
export function useElementWidth(fallback = 600) {
  const el = ref(null)
  const width = ref(fallback)
  let ro
  onMounted(() => {
    if (!el.value) return
    width.value = el.value.clientWidth || fallback
    if (typeof ResizeObserver === 'undefined') return
    ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width)
      if (w > 0) width.value = w
    })
    ro.observe(el.value)
  })
  onBeforeUnmount(() => ro?.disconnect())
  return { el, width }
}
