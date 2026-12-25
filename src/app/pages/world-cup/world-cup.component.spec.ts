import { ChangeDetectorRef } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router'
import { NEVER, of, throwError } from 'rxjs'
import { WorldCupComponent } from './world-cup.component'
import { SeoService } from '../../services/seo.service'
import {
  BracketResponse,
  HistoryStage,
  TeamRow,
  WorldCupService,
} from '../../services/world-cup.service'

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

describe('WorldCupComponent page', () => {
  const NEWEST = '2026-07-19'
  const EARLIER = '2026-07-05'

  const history = (stage: string) => ({
    tournament_key: '2026',
    stage,
    series: [
      { team: 'Spain', values: [14, 100] },
      { team: 'France', values: [27, 0] },
    ].map(({ team: name, values }) => ({
      team: name,
      points: [EARLIER, NEWEST].map((as_of_date, i) => ({
        as_of_date,
        label: null,
        n_played_matches_locked: [91, 104][i],
        value: values[i],
      })),
    })),
  })

  const bracket = (as_of_date: string, champion: string): BracketResponse => ({
    run_id: 1,
    as_of_date,
    tournament_key: '2026',
    group_winners: {},
    best_thirds: [],
    r32: [],
    r16: [],
    qf: [],
    sf: [],
    final_pair: ['Spain', 'France'],
    champion,
    match_details: null,
  })

  const scenarios = {
    as_of_date: EARLIER,
    matches: [
      {
        round: 'Final',
        teams: ['Spain', 'France'],
        p_win: [40, 60],
        n_sims: 1000,
        if_wins: { Spain: [{ team: 'Spain', winner_pct: 20 }], France: [] },
      },
    ],
  }

  async function open(
    query: Record<string, string>,
    overrides: Record<string, unknown> = {}
  ): Promise<ComponentFixture<WorldCupComponent>> {
    const wc = {
      getLatest: () =>
        of({
          run: { as_of_date: NEWEST, n_simulations: 2000000, n_played_matches_locked: 104 },
          leaderboard: [team('Spain', 100, 2150), team('France', 0, 2100)],
        }),
      getBracket: (opts: { as_of_date?: string } = {}) =>
        of(opts.as_of_date ? bracket(opts.as_of_date, 'Spain') : bracket(NEWEST, 'Spain')),
      getPlayedMatches: () => of({ matches: [] }),
      getReportCard: () => of(null),
      getScenarios: (opts: { as_of_date?: string } = {}) =>
        of(opts.as_of_date ? { scenarios } : null),
      getRetrospective: (opts: { as_of_date?: string } = {}) =>
        of({
          retrospective: {
            as_of_date: NEWEST,
            complete: !opts.as_of_date,
            podium: { champion: 'Spain', runner_up: 'France', third_place: null },
          },
        }),
      getHistory: ({ stage }: { stage: string }) => of(history(stage)),
      ...overrides,
    }
    TestBed.configureTestingModule({
      providers: [
        { provide: SeoService, useValue: { setPage: () => {} } },
        { provide: WorldCupService, useValue: wc },
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
      ],
    })
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true)
    const fixture = TestBed.createComponent(WorldCupComponent)

    fixture.detectChanges()
    await fixture.whenStable()
    return fixture
  }

  const el = (fixture: ComponentFixture<WorldCupComponent>) => fixture.nativeElement as HTMLElement

  it('opens the snapshot named in the URL, and the latest one for any other date', async () => {
    expect((await open({ date: EARLIER })).componentInstance.selectedDate).toBe(EARLIER)
    TestBed.resetTestingModule()
    const unknown = await open({ date: '2026-02-30', tab: 'odds' })
    expect(unknown.componentInstance.selectedDate).toBe(NEWEST)
    expect(unknown.componentInstance.tabSlug).toBe('odds')
    expect(el(unknown).textContent).not.toContain('Invalid Date')
  })

  it('states the outcome without waiting for the data, as in the prerendered page', async () => {
    const page = el(await open({}, { getLatest: () => NEVER }))
    expect(page.textContent).toContain('Loading predictions')
    expect(page.querySelector('.hero-result')?.textContent).toContain('Spain won')
  })

  it('measures what-if changes against the odds of the picked snapshot', async () => {
    const fixture = await open({ date: EARLIER, tab: 'what-if' })
    const cells = el(fixture).querySelectorAll('.scenario-table tbody td')
    expect(Array.from(cells).map((c) => c.textContent?.trim())).toEqual([
      '1',
      'Spain',
      '20.0%',
      '+6.0',
    ])
  })

  it('shows the date and match count of the picked snapshot in the header', async () => {
    const pills = (fixture: ComponentFixture<WorldCupComponent>) =>
      Array.from(el(fixture).querySelectorAll('.hero-meta dd')).map((d) => d.textContent?.trim())

    const fixture = await open({ date: EARLIER })
    expect(pills(fixture)).toEqual(['July 5, 2026', '91'])

    ;(el(fixture).querySelector('.snapshot-bar button') as HTMLButtonElement).click()
    fixture.detectChanges()
    await fixture.whenStable()
    expect(pills(fixture)).toEqual(['July 19, 2026', '2,000,000', '104'])
  })

  it('never lists how far teams got while an earlier snapshot is still loading', async () => {
    // The wrap-up for the earlier date has not answered, so the final one is still held.
    const fixture = await open(
      {},
      {
        getRetrospective: (opts: { as_of_date?: string } = {}) =>
          opts.as_of_date
            ? NEVER
            : of({
                retrospective: {
                  as_of_date: NEWEST,
                  complete: true,
                  podium: { champion: 'Spain', runner_up: 'France', third_place: null },
                },
              }),
      }
    )
    expect(el(fixture).querySelector('#standings-title')!.textContent).toContain('Final standings')

    const picker = el(fixture).querySelector('#snapshot-date') as HTMLSelectElement
    picker.value = EARLIER
    picker.dispatchEvent(new Event('change'))
    fixture.detectChanges()

    expect(el(fixture).querySelector('#standings-title')!.textContent!.trim()).toBe('Standings')
    expect(el(fixture).querySelector('.standings-table')!.textContent).not.toContain('Group stage')
    // Nor is the page still the wrap-up of the finished tournament.
    expect(el(fixture).querySelector('[role="tab"]')!.textContent!.trim()).toBe('Standings')
    expect(el(fixture).querySelector('app-wc-wrap-up')).toBeNull()
  })

  // The answers for an earlier date that never come, so the last snapshot's are still held.
  const pending = {
    getReportCard: (opts: { as_of_date?: string } = {}) => (opts.as_of_date ? NEVER : of(null)),
    getScenarios: (opts: { as_of_date?: string } = {}) =>
      opts.as_of_date ? NEVER : of({ scenarios }),
    getRetrospective: (opts: { as_of_date?: string } = {}) =>
      opts.as_of_date
        ? NEVER
        : of({
            retrospective: {
              as_of_date: NEWEST,
              complete: true,
              podium: { champion: 'Spain', runner_up: 'France', third_place: null },
            },
          }),
  }

  async function pickEarlier(fixture: ComponentFixture<WorldCupComponent>): Promise<void> {
    const picker = el(fixture).querySelector('#snapshot-date') as HTMLSelectElement
    picker.value = EARLIER
    picker.dispatchEvent(new Event('change'))
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  it('does not call the bracket complete while an earlier snapshot is still loading', async () => {
    const fixture = await open({ tab: 'bracket' }, pending)
    expect(el(fixture).querySelector('.panel-intro')!.textContent).toContain('completed bracket')

    await pickEarlier(fixture)

    const intro = el(fixture).querySelector('.panel-intro')!.textContent
    expect(intro).not.toContain('completed bracket')
    expect(intro).toContain('Showing the bracket as of')
  })

  it('draws no bracket until the one for the picked snapshot has arrived', async () => {
    const fixture = await open(
      { tab: 'bracket' },
      {
        ...pending,
        getBracket: (opts: { as_of_date?: string } = {}) =>
          opts.as_of_date ? NEVER : of(bracket(NEWEST, 'Spain')),
      }
    )
    expect(el(fixture).querySelector('app-wc-bracket')).not.toBeNull()

    await pickEarlier(fixture)

    // The finished bracket is still held, and must not sit under the earlier date.
    expect(fixture.componentInstance.bracket?.as_of_date).toBe(NEWEST)
    expect(el(fixture).querySelector('app-wc-bracket')).toBeNull()
    expect(
      el(fixture).querySelector('mat-tab-body.mat-mdc-tab-body-active')!.textContent
    ).toContain('Loading snapshot')
  })

  it('says so when the bracket of the picked snapshot cannot be loaded', async () => {
    const fixture = await open(
      { tab: 'bracket' },
      {
        getBracket: (opts: { as_of_date?: string } = {}) =>
          opts.as_of_date ? throwError(() => new Error('gone')) : of(bracket(NEWEST, 'Spain')),
      }
    )
    await pickEarlier(fixture)
    expect(el(fixture).querySelector('app-wc-bracket')).toBeNull()
    expect(
      el(fixture).querySelector('mat-tab-body.mat-mdc-tab-body-active')!.textContent
    ).toContain('could not be loaded')
  })

  it('holds back the grades of the last snapshot while an earlier one is still loading', async () => {
    const fixture = await open({ tab: 'grades' }, pending)
    expect(el(fixture).querySelector('app-wc-grades')).not.toBeNull()

    await pickEarlier(fixture)

    expect(el(fixture).querySelector('app-wc-grades')).toBeNull()
    expect(
      el(fixture).querySelector('mat-tab-body.mat-mdc-tab-body-active')!.textContent
    ).toContain('Loading snapshot')
  })

  it('shows the grades again once the earlier snapshot has answered', async () => {
    const fixture = await open({ tab: 'grades' })
    await pickEarlier(fixture)
    expect(el(fixture).querySelector('app-wc-grades')).not.toBeNull()
    expect(fixture.componentInstance.analyticsLoading).toBeFalse()
  })

  it('lists only the matches a snapshot had locked, not all played by the end of its day', async () => {
    const match = (match_date: string, home_team: string, away_team: string) => ({
      match_date,
      home_team,
      away_team,
      home_score: 1,
      away_score: 0,
      group_name: null,
    })
    const fixture = await open(
      { date: EARLIER },
      {
        getPlayedMatches: () =>
          of({
            matches: [
              ...Array.from({ length: 90 }, (_, i) =>
                match('2026-07-01', `Home ${i}`, `Away ${i}`)
              ),
              match(EARLIER, 'Brazil', 'Norway'),
              // Kicked off after the snapshot was made.
              match(EARLIER, 'Mexico', 'England'),
              match('2026-07-06', 'Portugal', 'Spain'),
            ],
          }),
      }
    )
    const listed = fixture.componentInstance.lockedMatchesForDate
    expect(fixture.componentInstance.lockedCountForDate).toBe(91)
    expect(listed.length).toBe(91)
    expect(listed.at(-1)!.home_team).toBe('Brazil')
  })

  it("reads the champion's odds before the final from the history", async () => {
    const fixture = await open({})
    expect(fixture.componentInstance.finalEvePct).toBe(14)
  })

  it('hands the bracket the team with the highest title odds in the picked snapshot', async () => {
    // The bracket stub has Spain winning; France leads the odds on this date.
    const fixture = await open({ date: EARLIER, tab: 'bracket' })
    expect(fixture.componentInstance.topOdds).toEqual({ team: 'France', pct: 27 })
    expect(el(fixture).querySelector('.path-note')?.textContent).toContain('France (27.0%)')

    // Until the new snapshot's bracket arrives, the one on screen is the old one.
    fixture.componentInstance.bracket = bracket(NEWEST, 'Spain')
    expect(fixture.componentInstance.topOdds).toBeNull()
  })

  it('says the odds chart is the same for every snapshot when an earlier one is picked', async () => {
    const note = 'covers every snapshot to the final'
    expect(el(await open({ date: EARLIER, tab: 'odds' })).textContent).toContain(note)
    TestBed.resetTestingModule()
    expect(el(await open({ tab: 'odds' })).textContent).not.toContain(note)
  })

  it('moves focus to the snapshot picker when the button back to the final goes away', async () => {
    const fixture = await open({ date: EARLIER })
    const button = el(fixture).querySelector('.snapshot-bar button') as HTMLButtonElement
    button.focus()
    button.click()
    fixture.detectChanges()
    await fixture.whenStable()

    expect(el(fixture).querySelector('.snapshot-bar button')).toBeNull()
    expect(document.activeElement?.id).toBe('snapshot-date')
  })
})
