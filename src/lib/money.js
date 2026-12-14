/**
 * Money is stored as integer minor units (paise/cents). Floats never touch a balance,
 * so 0.1 + 0.2 style drift cannot creep into totals.
 */
export const CURRENCIES = {
  INR: { label: 'Indian rupee (₹)', locale: 'en-IN' },
  USD: { label: 'US dollar ($)', locale: 'en-US' },
  EUR: { label: 'Euro (€)', locale: 'en-IE' },
  GBP: { label: 'Pound sterling (£)', locale: 'en-GB' },
}

export const toMinor = (amount) => Math.round(Number(amount) * 100)
export const toMajor = (minor) => minor / 100

const cache = new Map()
function formatter(currency, digits, compact) {
  const key = `${currency}|${digits}|${compact}`
  if (!cache.has(key)) {
    cache.set(
      key,
      new Intl.NumberFormat(CURRENCIES[currency]?.locale || 'en-US', {
        style: 'currency',
        currency: CURRENCIES[currency] ? currency : 'USD',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : {}),
      }),
    )
  }
  return cache.get(key)
}

/**
 * Format minor units. Whole amounts drop the ".00" ("₹1,250"), fractional ones keep it.
 * `sign: true` forces a leading + or − so income/expense read at a glance.
 */
export function fmtMoney(minor, currency = 'INR', { sign = false, compact = false } = {}) {
  if (minor == null || Number.isNaN(minor)) return '–'
  const abs = Math.abs(minor)
  const digits = compact ? 0 : abs % 100 === 0 ? 0 : 2
  const text = formatter(currency, digits, compact).format(abs / 100)
  if (minor < 0) return `−${text}`
  return sign && minor > 0 ? `+${text}` : text
}

/** "85,000", "1,250.50", "₹2,000", "1.5k", "2 lakh", "3cr" -> number of major units, or null. */
export function parseAmountText(text) {
  const m = String(text)
    .trim()
    .match(/^(?:₹|rs\.?|inr|usd|\$|€|£)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|cr|crores?)?$/i)
  if (!m) return null
  const n = parseFloat(m[1].replace(/,/g, ''))
  if (!Number.isFinite(n)) return null
  const unit = (m[2] || '').toLowerCase()
  const mult = unit === 'k' ? 1e3 : unit.startsWith('l') ? 1e5 : unit.startsWith('c') ? 1e7 : 1
  return n * mult
}

export const MAX_AMOUNT_MINOR = 100_000_000_00 // 100 crore: a sanity cap, not a real limit

/** "₹", "$", "€", "£" for a currency code. */
export function currencySymbol(currency = 'INR') {
  const parts = formatter(currency, 0, false).formatToParts(0)
  return parts.find((p) => p.type === 'currency')?.value || currency
}
