import { accuracyPct, pct, shortDay } from './wc-format'

describe('World Cup number formatting', () => {
  it('shows a percentage to one decimal', () => {
    expect(pct(12.345)).toBe('12.3%')
    expect(pct(0)).toBe('0.0%')
    expect(pct(100)).toBe('100.0%')
  })

  it('marks odds too small to show, and missing values', () => {
    expect(pct(0.04)).toBe('<0.1%')
    expect(pct(null)).toBe('-')
    expect(pct(undefined)).toBe('-')
  })

  it('shortens a snapshot date to month and day', () => {
    expect(shortDay('2026-06-11')).toBe('Jun 11')
    expect(shortDay('2026-07-05')).toBe('Jul 5')
  })

  it('works accuracy out from the count of correct calls, not the rounded rate', () => {
    const value = accuracyPct({ n: 104, accuracy: 0.6635, brier: null, log_loss: null })
    expect(value.toFixed(1)).toBe('66.3')
    expect(accuracyPct({ n: 0, accuracy: null, brier: null, log_loss: null })).toBe(0)
  })
})
