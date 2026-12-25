import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { of, throwError } from 'rxjs'
import { TeamRow, WorldCupService } from '../../services/world-cup.service'
import { WorldCupSummaryComponent } from './world-cup-summary.component'

const FIRST = '2026-06-11'
const LAST = '2026-07-19'

// Title odds in the first and last snapshot, and the stages each team got to.
const TEAMS: Record<string, { odds: [number, number]; reached: Partial<TeamRow> }> = {
  Spain: { odds: [14.78, 100], reached: { winner_pct: 100, final_pct: 100, sf_pct: 100 } },
  Argentina: { odds: [9.48, 0], reached: { final_pct: 100, sf_pct: 100 } },
  England: { odds: [5.82, 0], reached: { sf_pct: 100 } },
  Brazil: { odds: [13.7, 0], reached: { r16_pct: 100, r32_pct: 100 } },
  France: { odds: [12.26, 0], reached: { sf_pct: 100 } },
  Germany: { odds: [8.3, 0], reached: { r32_pct: 100 } },
}

const service = {
  getHistory: () =>
    of({
      series: Object.entries(TEAMS).map(([team, { odds }]) => ({
        team,
        points: [FIRST, LAST].map((as_of_date, i) => ({
          as_of_date,
          label: null,
          n_played_matches_locked: [2, 104][i],
          value: odds[i],
        })),
      })),
    }),
  getLatest: () =>
    of({
      run: { as_of_date: LAST, n_played_matches_locked: 104 },
      leaderboard: Object.entries(TEAMS).map(([team, { reached }]) => ({ team, ...reached })),
    }),
  getRetrospective: () =>
    of({
      retrospective: {
        podium: { champion: 'Spain', runner_up: 'Argentina', third_place: 'England' },
      },
    }),
}

describe('WorldCupSummaryComponent', () => {
  let fixture: ComponentFixture<WorldCupSummaryComponent>

  const clean = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const el = () => fixture.nativeElement as HTMLElement

  function create(overrides: Record<string, unknown> = {}): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: WorldCupService, useValue: { ...service, ...overrides } },
      ],
    })
    fixture = TestBed.createComponent(WorldCupSummaryComponent)
    fixture.detectChanges()
  }

  it('lists the top five of the first snapshot with how each team finished', () => {
    create()
    const rows = Array.from(el().querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.children, clean)
    )
    expect(rows).toEqual([
      ['Spain', '14.8%', 'Champion'],
      ['Brazil', '13.7%', 'Round of 16'],
      ['France', '12.3%', 'Semi-final'],
      ['Argentina', '9.5%', 'Runner-up'],
      ['Germany', '8.3%', 'Round of 32'],
    ])
  })

  it('names the snapshot the odds are from', () => {
    create()
    expect(clean(el().querySelector('.summary-title'))).toBe(
      'Top five in the June 11 snapshot and how they finished'
    )
    expect(clean(el().querySelector('.note'))).toContain('2 of 104 matches played')
  })

  it('says so when the data cannot be loaded', () => {
    create({ getHistory: () => throwError(() => new Error('No connection')) })
    expect(clean(el().querySelector('[role="alert"]'))).toBe('No connection')
    expect(el().querySelector('table')).toBeNull()
  })
})
