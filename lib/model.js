import { normalizeAccountUsageDocument, validateAccountUsageDocument } from './contract.js'

// Thresholds adapted from codex-usage-profile. See licenses/.
function getCardHeatmapLevel(value, maxValue) {
  if (value <= 0 || maxValue <= 0) {
    return 0
  }

  const ratio = value / maxValue

  if (ratio >= 0.75) return 4
  if (ratio >= 0.45) return 3
  if (ratio >= 0.2) return 2
  return 1
}

function formatCardTokenCount(n) {
  if (n === null) return '—'
  const unit = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([t]) => n >= t)
  return unit ? String(Number((n / unit[0]).toFixed(2))) + unit[1] : String(n)
}

function formatCardStreak(n) {
  return n === null ? '—' : n + (n === 1 ? ' day' : ' days')
}

export const FIELDS = [
  ['lifetimeTokens', 'Lifetime tokens'],
  ['peakDailyTokens', 'Peak tokens'],
  ['longestRunningTurnSec', 'Longest task'],
  ['longestStreakDays', 'Longest streak'],
  ['currentStreakDays', 'Current streak']
]

// The SDK timestamp is kept intact. Source-dated buckets are never shifted by the time zone.
export function captureStamp(doc) {
  const value = doc.capturedAt
  if (value.length === 10) return value
  if (doc.source !== 'account/usage/read') return value.slice(0,16).replace('T',' ') + ' UTC'
  const offset = -new Date(value).getTimezoneOffset()
  const local = new Date(Date.parse(value) + offset * 60000).toISOString().slice(0,16).replace('T',' ')
  const pad = n => String(n).padStart(2,'0')
  return local + ' UTC' + (offset < 0 ? '−' : '+') + pad(Math.floor(Math.abs(offset)/60)) + ':' + pad(Math.abs(offset)%60)
}

export class InputError extends Error {}
export function check(ok, message = 'Invalid input.') {
  if (!ok) throw new InputError(message)
}
export const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const integer = n => Number.isSafeInteger(n) && n >= 0
const day = 86400000
const iso = ms => new Date(ms).toISOString().slice(0, 10)
function validDay(value) {
  return typeof value === 'string' && /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && iso(Date.parse(value)) === value
}
function coverage(rows) {
  const dates = (rows ?? []).map(r => r.startDate).sort()
  return { first: dates[0] ?? null, last: dates.at(-1) ?? null, count: dates.length }
}

export function accountSnapshot(doc) {
  check(validateAccountUsageDocument(doc).ok && (Object.values(doc.summary).some(n => n !== null) || doc.dailyUsageBuckets?.length), 'The account returned an unexpected data format.')
  const normalized = normalizeAccountUsageDocument(doc)
  return { ...normalized, source: 'account/usage/read', coverage: coverage(normalized.dailyUsageBuckets) }
}

// Numeric strings without a suffix are exact. Compact notation is display-only.
function manualMetric(x, i) {
  if (x === null || x === undefined || x === '' || x === '—') return null
  if (integer(x)) return x
  const error = 'Check the value for ' + FIELDS[i][1] + '. Leave it blank if unknown.'
  check(typeof x === 'string' && x.length <= 40, error)
  const text = x.trim()
  if (!text) return null
  if (/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) {
    const n = Number(text.replaceAll(',', ''))
    check(integer(n), error)
    return n
  }
  if (i < 2 && /^([≈~] ?)?\d{1,12}(?:\.\d{1,6})? ?[kmbt]$/i.test(text)) return text
  if (i === 2 && /^(?:[≈~] ?)?(?=\d)(?:\d{1,10}h *)?(?:\d{1,2}m *)?(?:\d{1,2}s)?$/i.test(text)) return text
  if (i >= 3 && /^\d{1,15} (?:day|days)$/i.test(text)) return Number(text.split(' ')[0])
  throw new InputError(error)
}

export function manualSnapshot(doc) {
  check(object(doc) && object(doc.summary), 'Include a summary object and a capturedAt date in the JSON.')
  check(doc.contractVersion === undefined || doc.contractVersion === 1, 'Unsupported JSON version.')
  const capturedAt = doc.capturedAt
  check(typeof capturedAt === 'string' && validDay(capturedAt.slice(0, 10))
    && (capturedAt.length === 10 || /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(capturedAt))
    && (capturedAt.length === 10 ? capturedAt <= iso(Date.now() + 14 * 3600000) : Date.parse(capturedAt) <= Date.now() + 300000), 'Enter a valid capture date (YYYY-MM-DD) or UTC timestamp. Future dates are invalid.')
  const summary = Object.fromEntries(FIELDS.map(([key], i) => [key, manualMetric(doc.summary[key], i)]))
  const rows = doc.dailyUsageBuckets ?? null
  const levels = doc.dailyLevels ?? null
  check(!(rows?.length && levels?.length), 'Use either daily token counts or heatmap levels for all dates.')
  function readRows(items, key) {
    if (items === null) return null
    check(Array.isArray(items) && items.length <= 20000, 'Daily records must be an array with up to 20,000 entries.')
    const seen = new Set()
    return items.map(item => {
      check(object(item) && validDay(item.startDate) && item.startDate <= capturedAt.slice(0, 10)
        && !seen.has(item.startDate), 'Each daily record needs a unique, valid startDate on or before the capture date.')
      seen.add(item.startDate)
      check(integer(item[key]) && (key !== 'level' || item[key] <= 4),
        'Use whole numbers for daily tokens (0 or higher) and levels (0–4).')
      return { startDate: item.startDate, [key]: item[key] }
    }).sort((a,b) => a.startDate.localeCompare(b.startDate))
  }
  const dailyUsageBuckets = readRows(rows, 'tokens')
  const dailyLevels = readRows(levels, 'level')
  const range = coverage(dailyLevels?.length ? dailyLevels : dailyUsageBuckets)
  check(range.count || Object.values(summary).some(v => v !== null), 'Enter at least one statistic or a daily record with a date.')
  return { source: 'screenshot/manual', capturedAt, summary, dailyUsageBuckets, dailyLevels, coverage: range }
}

export function duration(seconds) {
  if (seconds === null) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor(seconds / 60) % 60
  const s = seconds % 60
  return [h ? h + 'h' : '', h || m ? m + 'm' : '', s || !seconds ? s + 's' : ''].filter(Boolean).join(' ')
}

export function stats(doc) {
  return FIELDS.map(([key, label], i) => {
    const raw = doc.summary[key]
    const typed = typeof raw === 'string'
    const approx = typed && (i < 2 || /^[≈~]/.test(raw))
    const value = typed ? (approx && !/^[≈~]/.test(raw) ? '≈' : '') + raw
      : i < 2 ? formatCardTokenCount(raw) : i === 2 ? duration(raw) : formatCardStreak(raw)
    return { key, label, value, rawValue: typed ? null : raw, approximate: approx }
  })
}

// Derived from postmelee's 7-row, Sunday-first heatmap. Absence and future have no numeric value.
export function heatmap(doc, weeks) {
  check([26, 52].includes(weeks))
  const captureDay = captureStamp(doc).slice(0, 10)
  // A dated server record can already be on the UTC capture day in a westerly zone.
  const last = doc.coverage?.last
  const today = last && last > captureDay && last <= doc.capturedAt.slice(0,10) ? last : captureDay
  const t = Date.parse(today)
  const first = t - ((weeks - 1) * 7 + new Date(t).getUTCDay()) * day
  const levelsOnly = Boolean(doc.dailyLevels?.length)
  const data = new Map((levelsOnly ? doc.dailyLevels : doc.dailyUsageBuckets ?? []).map(x => [x.startDate, x]))
  const cells = Array.from({ length: weeks * 7 }, (_, index) => {
    const date = iso(first + day * index)
    const row = data.get(date)
    const state = date > today ? 'future' : !row ? 'missing' : levelsOnly ? 'level' : row.tokens ? 'used' : 'zero'
    return { date, column: Math.floor(index / 7), row: index % 7, state,
      tokens: state === 'used' || state === 'zero' ? row.tokens : null, level: state === 'level' ? row.level : null }
  })
  // Both layouts compare usage to the peak across the full snapshot.
  let peak = 0
  if (!levelsOnly) for (const row of data.values()) peak = Math.max(peak,row.tokens)
  for (const cell of cells) {
    if (cell.state === 'zero') cell.level = 0
    if (cell.state === 'used') cell.level = getCardHeatmapLevel(cell.tokens,peak)
  }
  return { cells, today, weeks, levelsOnly, first: cells[0].date, available: cells.some(c => c.level !== null) }
}

export function checkLayout(layout) {
  check(['classic','five','detailed'].includes(layout), 'Choose Classic 4, Classic 5 or Detailed 5.')
}

export function preferences(input) {
  check(object(input))
  const { theme, weeks, layout = 'classic', scale = 1 } = input
  check(['dark','light'].includes(theme) && [26,52].includes(weeks))
  checkLayout(layout)
  check([1,2].includes(scale))
  function clean(key, max) {
    const text = input[key] ?? ''
    check(typeof text === 'string' && text.length <= max && !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(text), 'Check the length and remove any control characters from the display name, username and plan.')
    return text.trim()
  }
  return { theme, weeks, layout, scale, displayName: clean('displayName', 80), username: clean('username', 96).replace(/^@+/, ''), plan: clean('plan', 32) }
}

export const defaultPrefs = preferences({theme:'dark', weeks:26})
