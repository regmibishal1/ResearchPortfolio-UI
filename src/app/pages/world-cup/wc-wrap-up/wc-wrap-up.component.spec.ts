import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Retrospective } from '../../../services/world-cup.service'
import { WcWrapUpComponent } from './wc-wrap-up.component'

describe('WcWrapUpComponent', () => {
  const retro = {
    as_of_date: '2026-07-19',
    complete: true,
    podium: { champion: 'Spain', runner_up: 'France', third_place: null },
    verdict: {
      pre_tournament_favorite: 'Spain',
      pre_tournament_favorite_pct: 14.2,
      champion_pre_tournament_pct: 14.2,
      champion_first_favorite_on: '2026-06-11',
      champion_days_as_favorite: 30,
      snapshot_days: 34,
      champion_final_eve_pct: 58.04,
      called_champion_pre_tournament: true,
    },
    metrics: {
      n_matches: 104,
      model: { n: 104, accuracy: 0.6635, brier: 0.1912, log_loss: 0.5631 },
      baseline: { n: 104, accuracy: 0.625, brier: 0.2004, log_loss: 0.5822 },
    },
    biggest_swings: [
      { team: 'Spain', date: '2026-07-15', from_pct: 40, to_pct: 58, delta: 18 },
      { team: 'Brazil', date: '2026-07-04', from_pct: 12, to_pct: 0, delta: -12 },
    ],
  } as Retrospective

  let fixture: ComponentFixture<WcWrapUpComponent>

  const el = () => fixture.nativeElement as HTMLElement
  const text = (selector: string) =>
    Array.from(el().querySelectorAll(selector)).map((n) => n.textContent?.trim())

  beforeEach(() => {
    fixture = TestBed.createComponent(WcWrapUpComponent)
    fixture.componentRef.setInput('retro', retro)
    fixture.detectChanges()
  })

  it('names the podium and leaves out a third place that was not recorded', () => {
    expect(text('.podium dt')).toEqual(['Champion', 'Runner-up'])
    expect(text('.podium dd')).toEqual(['Spain', 'France'])
  })

  it('says whether the day-one favorite went on to win', () => {
    const verdict = el().querySelector('.tile-grid')?.textContent ?? ''
    expect(verdict).toContain('Called the champion on day one')
    expect(verdict).toContain('30 of 34')
    expect(verdict).toContain('58.0%')
  })

  it('takes the odds before the final from the history when it has them', () => {
    fixture.componentRef.setInput('retro', {
      ...retro,
      verdict: { ...retro.verdict, champion_final_eve_pct: 60.95 },
    })
    fixture.componentRef.setInput('finalEvePct', 60.9492)
    fixture.detectChanges()
    expect(el().querySelector('.tile-grid')?.textContent).toContain('60.9%')
  })

  it('keeps the match, the team and the last column of each table on phones', () => {
    const hidden = text('th.wide-only')
    expect(hidden).toEqual(['From', 'To'])
    for (const row of Array.from(el().querySelectorAll('tbody tr'))) {
      expect(row.querySelectorAll('td.wide-only').length).toBe(hidden.length)
      expect(row.lastElementChild?.classList).not.toContain('wide-only')
    }
  })

  it('grades accuracy from the count of correct calls', () => {
    const grades = el().querySelectorAll('.tile-grid')[1]?.textContent ?? ''
    expect(grades).toContain('66.3%')
    expect(grades).toContain('Elo baseline 62.5%')
  })

  it('signs each daily swing and skips sections with no data', () => {
    expect(text('.wc-h2')).toEqual(["The model's verdict", 'Final grades', 'Biggest daily swings'])
    expect(text('tbody td:last-child')).toEqual(['+18.0', '-12.0'])
    expect(el().querySelector('.delta-up')?.textContent?.trim()).toBe('+18.0')
    expect(el().querySelector('.delta-down')?.textContent?.trim()).toBe('-12.0')
  })
})
