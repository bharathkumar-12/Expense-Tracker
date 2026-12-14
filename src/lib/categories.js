/**
 * Categories drive icons, colours, budgets and the quick-entry guesser.
 * `keywords` are matched as whole words against the note.
 */
export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Dining & coffee', icon: 'utensils', color: '#d9622b', keywords: ['coffee', 'cafe', 'lunch', 'dinner', 'breakfast', 'restaurant', 'swiggy', 'zomato', 'pizza', 'burger', 'biryani', 'snacks', 'chai', 'starbucks', 'dining', 'takeout', 'brunch'] },
  { id: 'groceries', label: 'Groceries', icon: 'basket', color: '#4c9a2a', keywords: ['grocery', 'groceries', 'dmart', 'bigbasket', 'blinkit', 'zepto', 'vegetables', 'fruits', 'milk', 'supermarket', 'kirana', 'market'] },
  { id: 'transport', label: 'Transport', icon: 'car', color: '#2f7fd3', keywords: ['uber', 'ola', 'rapido', 'metro', 'bus', 'taxi', 'cab', 'petrol', 'fuel', 'diesel', 'parking', 'toll', 'auto', 'train', 'commute'] },
  { id: 'housing', label: 'Rent & home', icon: 'home', color: '#8b5cf6', keywords: ['rent', 'maintenance', 'furniture', 'repair', 'plumber', 'mortgage', 'emi', 'society', 'housing', 'home'] },
  { id: 'utilities', label: 'Bills & utilities', icon: 'bolt', color: '#0e9aa7', keywords: ['electricity', 'water', 'gas', 'internet', 'wifi', 'broadband', 'mobile', 'recharge', 'phone', 'bill', 'utility', 'utilities', 'power'] },
  { id: 'health', label: 'Health', icon: 'heart', color: '#d6336c', keywords: ['doctor', 'pharmacy', 'medicine', 'medical', 'hospital', 'gym', 'dentist', 'clinic', 'health', 'yoga', 'therapy', 'lab', 'checkup'] },
  { id: 'shopping', label: 'Shopping', icon: 'bag', color: '#c28b00', keywords: ['amazon', 'flipkart', 'myntra', 'shopping', 'clothes', 'shoes', 'shirt', 'jeans', 'electronics', 'gadget', 'headphones', 'ikea', 'order'] },
  { id: 'entertainment', label: 'Entertainment', icon: 'film', color: '#b5479b', keywords: ['movie', 'cinema', 'concert', 'game', 'games', 'steam', 'playstation', 'bookmyshow', 'show', 'party', 'bar', 'pub', 'drinks'] },
  { id: 'subscriptions', label: 'Subscriptions', icon: 'repeat', color: '#5b6ee1', keywords: ['netflix', 'spotify', 'prime', 'hotstar', 'youtube', 'icloud', 'subscription', 'chatgpt', 'notion', 'adobe', 'dropbox', 'membership'] },
  { id: 'travel', label: 'Travel', icon: 'plane', color: '#2a8f6f', keywords: ['flight', 'hotel', 'airbnb', 'trip', 'vacation', 'holiday', 'booking', 'visa', 'resort', 'airline', 'travel'] },
  { id: 'education', label: 'Learning', icon: 'book', color: '#a0522d', keywords: ['course', 'udemy', 'coursera', 'books', 'book', 'tuition', 'school', 'college', 'exam', 'workshop', 'class'] },
  { id: 'personal', label: 'Personal care', icon: 'sparkle', color: '#c2566a', keywords: ['salon', 'haircut', 'spa', 'skincare', 'cosmetics', 'grooming', 'barber'] },
  { id: 'other', label: 'Other', icon: 'tag', color: '#6b7280', keywords: [] },
]

export const INCOME_CATEGORIES = [
  { id: 'salary', label: 'Salary', icon: 'briefcase', color: '#2e8b57', keywords: ['salary', 'paycheck', 'payroll', 'wages', 'stipend', 'pay'] },
  { id: 'freelance', label: 'Freelance', icon: 'laptop', color: '#1f8a8a', keywords: ['freelance', 'invoice', 'client', 'consulting', 'gig', 'contract', 'project'] },
  { id: 'investment', label: 'Investments', icon: 'trend', color: '#4f7cac', keywords: ['dividend', 'interest', 'mutual', 'stocks', 'returns', 'profit', 'fd', 'maturity', 'capital'] },
  { id: 'gift', label: 'Gifts', icon: 'gift', color: '#b0689a', keywords: ['gift', 'birthday', 'present', 'allowance', 'inheritance'] },
  { id: 'refund', label: 'Refunds', icon: 'undo', color: '#7a8f2a', keywords: ['refund', 'reimbursement', 'cashback', 'return', 'reversal', 'chargeback'] },
  { id: 'other-income', label: 'Other income', icon: 'coins', color: '#6b7280', keywords: ['sold', 'sale', 'bonus', 'rental', 'commission', 'prize'] },
]

export const CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]
const BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))

export const getCategory = (id) => BY_ID[id] || BY_ID.other
export const categoriesFor = (type) => (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)
export const isCategoryOf = (id, type) => categoriesFor(type).some((c) => c.id === id)
export const defaultCategory = (type) => (type === 'income' ? 'other-income' : 'other')

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Best-guess category for a free-text note, or null when nothing matches. */
export function guessCategory(note, type) {
  const words = ` ${String(note).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `
  let best = null
  let bestLen = 0
  for (const cat of categoriesFor(type)) {
    for (const kw of cat.keywords) {
      if (kw.length > bestLen && new RegExp(` ${escapeRe(kw)}s? `).test(words)) {
        best = cat.id
        bestLen = kw.length
      }
    }
  }
  return best
}
