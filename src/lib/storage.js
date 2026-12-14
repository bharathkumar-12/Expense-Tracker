/** localStorage that never throws (private mode, quota, tests). */
const PREFIX = 'smart-expense:v2:'

export function load(key, fallback) {
  try {
    const raw = globalThis.localStorage?.getItem(PREFIX + key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function save(key, value) {
  try {
    globalThis.localStorage?.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function clearAll() {
  try {
    const ls = globalThis.localStorage
    Object.keys(ls).filter((k) => k.startsWith(PREFIX)).forEach((k) => ls.removeItem(k))
  } catch {
    /* ignore */
  }
}
