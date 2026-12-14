# Expense Tracker

A personal expense tracker you can type into. Write `Lunch 250 yesterday` and it becomes a categorised, dated transaction. Budgets watch your pace through the month, and plain-language insights tell you what changed.

Everything runs in the browser. There is no backend, no account and no API key; data lives in `localStorage` and can be exported as JSON or CSV.

**Live demo:** https://track-transactions.netlify.app/

![Overview in light theme](docs/screenshots/overview-light.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/overview-dark.png" alt="Overview in dark theme" /></td>
    <td width="50%"><img src="docs/screenshots/budgets.png" alt="Budgets page with pace markers" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/transactions.png" alt="Transactions grouped by day with filters" /></td>
    <td align="center"><img src="docs/screenshots/mobile.png" alt="Overview on a phone" width="260" /></td>
  </tr>
</table>

## What it does

- **Quick add.** A single input that understands amounts (`250`, `1,250.50`, `85k`, `2 lakh`), dates (`yesterday`, `5 dec`, `12/03`, `last friday`), income (`+85k salary`) and categories (`uber` → Transport). A live preview shows what it understood before anything is saved, and "Edit details" hands the draft to the full form.
- **Spending pace.** A cumulative chart of the month against last month, with a projected month-end total.
- **Budgets with a pace marker.** Per-category monthly limits. Each bar carries a tick for *where you usually are by today*, learned from your previous months, so a bill that is always paid on the 5th isn't flagged as a runaway.
- **Suggested budgets.** One click proposes limits from your last three months, with a small cushion. Fixed costs like rent are left out.
- **Insights.** Rule-based, so every line is explainable: categories over or heading over budget, savings rate, the biggest change from last month, upcoming recurring payments.
- **Recurring payments.** Subscriptions and bills are detected from history (same note, ~monthly, stable amount) and shown under "Coming up".
- **Transactions.** Search, type and category filters that live in the URL (shareable, reload-safe), grouped by day, edit and delete with **Undo** instead of confirm dialogs.
- **Month browsing** with `?m=YYYY-MM` links, **light / dark / system** theme, INR / USD / EUR / GBP display.
- **Your data stays yours.** JSON backup and restore, CSV export and import (flexible columns and date formats, duplicates skipped, skipped rows explained), and a one-click erase.

A fresh visit starts with six months of generated sample data so there is something to explore. A banner says so, and "Clear sample data" removes only the sample rows, leaving anything you added.

## Quick-add grammar

| You type | It understands |
| --- | --- |
| `Coffee 180` | Expense, Dining & coffee, ₹180, today |
| `Uber 340 yesterday` | Expense, Transport, ₹340, yesterday |
| `+85k salary 1 dec` | Income, Salary, ₹85,000, 1 Dec |
| `Rent 22,000 on 5th dec` | Expense, Rent & home, ₹22,000, 5 Dec |
| `Dinner 1450 last friday` | Expense, Dining & coffee, ₹1,450, most recent Friday |

Dates are day-first (`03/12` is 3 December). A year-less date in the future means last year. If no amount is found, nothing is added and the input says why. The parser is deterministic and offline; it lives in `src/lib/parser.js` and is covered by tests.

## How the numbers are computed

- **Money is stored as integer minor units** (paise or cents). Floats never touch a balance, so totals cannot drift.
- **Month-end projection** is not a straight line, because rent is not a daily expense. For the month in progress it divides what you have spent by the share of a typical month that was normally spent by today (from the previous up to three months, per category). With less than two months of history it falls back to a straight line, and it declines to guess in the first week of the month.
- **Budget status** is *over* at 100%, *watch* from 80% or when the projection exceeds the limit, otherwise *on track*.
- **Recurring detection** needs at least three payments with the same normalised note, amounts within ±10% of the median and gaps of 24–38 days.

## Tech stack

Vue 3 (Composition API, `<script setup>`), Pinia, Vue Router, Vite 7, Tailwind CSS 3, Vitest. Fonts (Geist) are self-hosted via Fontsource, so the app makes no third-party requests.

Compared with the previous version, FormKit, FontAwesome, vue-toastification and the runtime-loaded Google Charts script were removed in favour of a small icon component, native `<dialog>`, an Undo toast and hand-written SVG charts. The production entry bundle is about 54 kB gzipped.

## Getting started

Requires Node.js 20.19+ or 22.12+ (a Vite 7 requirement).

```bash
npm install
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |

### Deploying

It is a static site. Because it uses history-mode routing, the host must serve `index.html` for unknown paths so that reloading `/budgets` works. `public/_redirects` does this on Netlify; on other hosts add the equivalent rewrite.

## Project structure

```
src/
  lib/          Pure logic, no Vue: money, dates, categories, parser, ledger maths,
                recurring detection, insights, demo data, backup / CSV, storage
  stores/       Pinia: ledger (transactions + budgets), settings (theme + currency)
  composables/  useMonth (URL-synced month), toasts, confirm dialog, transaction dialog
  components/   Small presentational pieces, including the SVG PaceChart
  views/        Overview, Transactions, Budgets, Settings
tests/          Vitest suites for the logic in src/lib
```

Almost all behaviour sits in `src/lib` as plain functions, which is why it is well covered by fast unit tests (73 at the time of writing): the parser, money and date helpers, ledger totals, pace projection, budgets, recurring detection, insights, and JSON / CSV import with its edge cases (formula injection in CSV cells, malformed files, bad records).

## Accessibility

- Semantic landmarks, a skip link, and a visible focus ring on every control.
- Native `<dialog>` for modals (focus trap, Escape, focus return), labelled form fields with inline errors announced as alerts.
- Status is never colour alone: budget states carry an icon and a word, insights carry a hidden tone label, and income and expense amounts are signed.
- Charts have text alternatives (a written summary of the pace chart; the six-month chart is a set of labelled buttons).
- Respects `prefers-reduced-motion` and `prefers-color-scheme`; targets are at least 24 px.
- Checked with axe-core (WCAG 2.1 A/AA) in both themes across every page, the add dialog and budget editing during development.

## Privacy and security

- No network calls: no analytics, no CDN fonts, no API keys, nothing to leak. Anything stored is in your browser's `localStorage` under the `smart-expense:v2:` prefix.
- Imported JSON and CSV are validated record by record; unexpected fields are dropped and amounts must be positive integers. CSV exports neutralise spreadsheet formula injection (`=`, `+`, `-`, `@`).
- Vue's template escaping is the only rendering path for user text; there is no `v-html`.

## Going further

The app is shaped so a backend could be added without rewriting it: persistence is isolated in `src/lib/storage.js` and the ledger store (`src/stores/ledger.js`), and all domain logic is already pure. Reasonable next steps would be syncing the store to an API, multi-currency with stored exchange rates, and split transactions.

## License

MIT. See [LICENSE](LICENSE).
