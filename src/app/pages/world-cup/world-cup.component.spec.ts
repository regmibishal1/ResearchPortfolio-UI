import { ChangeDetectorRef } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router'
import { of } from 'rxjs'
import { WorldCupComponent } from './world-cup.component'
import { SeoService } from '../../services/seo.service'
import { HistoryStage, TeamRow, WorldCupService } from '../../services/world-cup.service'

// The constructor only sets page metadata, so the component can be built
// directly (inside an injection context, with stub services) to exercise its
// own logic without standing up the full data-loading view.
function makeComponent(): WorldCupComponent {
  TestBed.configureTestingModule({
    providers: [
      { provide: SeoService, useValue: { setPage: () => {} } },
      { provide: WorldCupService, useValue: {} },
      { provide: ChangeDetectorRef, useValue: { markForCheck: () => {} } },
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
    ],
  })
  return TestBed.runInInjectionContext(() => new WorldCupComponent())
}

function team(name: string, winner: number, elo: number): TeamRow {
  return {
    team: name,
    winner_pct: winner,
    final_pct: winner * 2,
    sf_pct: winner * 3,
    qf_pct: winner * 3.5,
    r16_pct: winner * 4,
    r32_pct: 100,
    elo,
  }
}

describe('WorldCupComponent tabs', () => {
  type Internals = {
    retro: { complete: boolean } | null
    latest: { run: { n_played_matches_locked: number } } | null
    scenarios: { matches: unknown[] } | null
  }

  function setup(complete: boolean, scenarios: number): WorldCupComponent {
    const cmp = makeComponent()
    const state = cmp as unknown as Internals
    state.retro = { complete }
    state.latest = { run: { n_played_matches_locked: complete ? 104 : 80 } }
    state.scenarios = { matches: new Array(scenarios).fill({}) }
    return cmp
  }

  it('shows four tabs once the tournament is complete, starting with the wrap-up', () => {
    const cmp = setup(true, 2)
    expect(cmp.tabs.map((t) => t.slug)).toEqual(['wrap-up', 'bracket', 'odds', 'grades'])
  })

  it('swaps in standings and the what-if view for snapshots before the final', () => {
    const cmp = setup(false, 2)
    expect(cmp.tabs.map((t) => t.slug)).toEqual([
      'standings',
      'bracket',
      'odds',
      'grades',
      'what-if',
    ])
  })

  it('leaves the what-if tab out when the snapshot has no upcoming matches', () => {
    const cmp = setup(false, 0)
    expect(cmp.tabs.map((t) => t.slug)).not.toContain('what-if')
  })

  it('opens the tab named in the URL and falls back to the first for any other', () => {
    const cmp = setup(true, 0)
    cmp.tabSlug = 'odds'
    expect(cmp.selectedTabIndex).toBe(2)
    cmp.tabSlug = 'what-if'
    expect(cmp.selectedTabIndex).toBe(0)
    cmp.tabSlug = 'nonsense'
    expect(cmp.selectedTabIndex).toBe(0)
  })
})

describe('WorldCupComponent snapshot links', () => {
  it('keeps the What-if tab in the URL once the snapshot data shows that tab exists', () => {
    const cmp = makeComponent()
    const state = cmp as unknown as {
      wc: Record<string, () => unknown>
      latest: { run: { n_played_matches_locked: number }; leaderboard: TeamRow[] }
      availableDates: string[]
      dateLockMap: Map<string, number>
      fetchHistoricalAnalytics: () => void
    }
    state.latest = { run: { n_played_matches_locked: 104 }, leaderboard: [] }
    state.availableDates = ['2026-07-19', '2026-07-05']
    state.dateLockMap = new Map([['2026-07-05', 91]])
    state.wc = {
      getReportCard: () => of(null),
      getRetrospective: () => of({ retrospective: { complete: false } }),
      getScenarios: () => of({ scenarios: { as_of_date: '2026-07-05', matches: [{}] } }),
    }
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true)
    cmp.selectedDate = '2026-07-05'
    cmp.tabSlug = 'what-if'

    state.fetchHistoricalAnalytics()

    expect(cmp.tabs.map((t) => t.slug)).toContain('what-if')
    const [, extras] = navigate.calls.mostRecent().args
    expect(extras?.queryParams).toEqual({ tab: 'what-if', date: '2026-07-05', round: null })
  })
})

describe('WorldCupComponent standings for a snapshot', () => {
  type Internals = {
    latest: { run: { n_played_matches_locked: number }; leaderboard: TeamRow[] }
    availableDates: string[]
    historyIndex: Map<string, Map<string, Partial<Record<HistoryStage, number>>>>
    rebuildLeaderboard: () => void
  }

  const NEWEST = '2026-07-19'
  const EARLIER = '2026-07-05'
  const BEFORE = '2026-07-04'

  function setup(): WorldCupComponent {
    const cmp = makeComponent()
    const state = cmp as unknown as Internals
    state.latest = {
      run: { n_played_matches_locked: 104 },
      leaderboard: [team('Spain', 100, 2150), team('France', 0, 2100)],
    }
    state.availableDates = [NEWEST, EARLIER, BEFORE]
    state.historyIndex = new Map([
      [
        EARLIER,
        new Map([
          ['Spain', { winner: 30 }],
          ['France', { winner: 20 }],
        ]),
      ],
      [
        BEFORE,
        new Map([
          ['Spain', { winner: 25 }],
          ['France', { winner: 20 }],
        ]),
      ],
    ])
    return cmp
  }

  it('shows the final standings with no change column on the latest snapshot', () => {
    const cmp = setup()
    cmp.selectedDate = NEWEST
    ;(cmp as unknown as Internals).rebuildLeaderboard()

    expect(cmp.leaderboard.map((r) => r.winner_pct)).toEqual([100, 0])
    expect(cmp.deltaMap.size).toBe(0)
  })

  it('rebuilds an earlier snapshot from the history and measures the change since the day before', () => {
    const cmp = setup()
    cmp.selectedDate = EARLIER
    ;(cmp as unknown as Internals).rebuildLeaderboard()

    expect(cmp.leaderboard.map((r) => [r.team, r.winner_pct, r.elo])).toEqual([
      ['Spain', 30, 2150],
      ['France', 20, 2100],
    ])
    // France did not move, so it gets no change entry.
    expect([...cmp.deltaMap]).toEqual([['Spain', 5]])
  })

  it('stops sorting by change when the latest snapshot is picked again', () => {
    const cmp = setup()
    cmp.standingsSort = { key: 'delta', asc: true }
    cmp.selectedDate = NEWEST
    ;(cmp as unknown as Internals).rebuildLeaderboard()

    expect(cmp.standingsSort).toEqual({ key: 'winner_pct', asc: true })
  })
})
