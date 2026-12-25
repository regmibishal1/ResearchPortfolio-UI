import { MetricSummary } from '../../services/world-cup.service'

/** A percentage to one decimal, with "<0.1%" for odds too small to show. */
export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-'
  if (value > 0 && value < 0.05) return '<0.1%'
  return `${value.toFixed(1)}%`
}

/** A snapshot date (2026-06-11) as "Jun 11". */
export function shortDay(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Accuracy as a percentage, from the count of correct calls. The API rounds
 * accuracy to four places, so 69 of 104 (66.346%) arrives as 0.6635 and would
 * round up a second time to 66.4%.
 */
export function accuracyPct(m: MetricSummary): number {
  if (m.accuracy === null || !m.n) return 0
  return (Math.round(m.accuracy * m.n) / m.n) * 100
}
