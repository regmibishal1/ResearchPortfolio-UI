import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject,
} from '@angular/core'
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { ActivatedRoute, Router, RouterModule } from '@angular/router'
import { FormsModule } from '@angular/forms'
import { MatTabsModule } from '@angular/material/tabs'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { SeoService } from '../../services/seo.service'
import { BRACKET_ROUNDS, BracketRound, WcBracketComponent } from './wc-bracket/wc-bracket.component'
import { WcGradesComponent } from './wc-grades/wc-grades.component'
import { WcOddsComponent } from './wc-odds/wc-odds.component'
import { WcPlayedMatchesComponent } from './wc-played-matches/wc-played-matches.component'
import { StandingsSort, WcStandingsComponent } from './wc-standings/wc-standings.component'
import { WcWhatIfComponent } from './wc-what-if/wc-what-if.component'
import { WcWrapUpComponent } from './wc-wrap-up/wc-wrap-up.component'
import { EnrichedMatch, enrichPlayedMatches } from './wc-matches'
import { forkJoin, of } from 'rxjs'
import { catchError } from 'rxjs/operators'
import {
  BracketResponse,
  HistoryResponse,
  HistoryStage,
  LatestResponse,
  PlayedMatchesResponse,
  ReportCard,
  ReportCardResponse,
  Retrospective,
  RetrospectiveResponse,
  Scenarios,
  ScenariosResponse,
  TeamRow,
  WorldCupService,
} from '../../services/world-cup.service'

/** Matches in the 2026 tournament: 72 in the groups, 32 in the knockouts. */
const TOTAL_MATCHES = 104

/**
 * The World Cup dashboard: loads the snapshots, tracks which one is picked
 * and which tab is open (both kept in the URL), and hands each tab its data.
 * Each tab is its own component in this folder.
 */
@Component({
  selector: 'app-world-cup',
  imports: [
    RouterModule,
    FormsModule,
    MatTabsModule,
    MatProgressSpinnerModule,
    DatePipe,
    DecimalPipe,
    NgTemplateOutlet,
    WcBracketComponent,
    WcGradesComponent,
    WcOddsComponent,
    WcPlayedMatchesComponent,
    WcStandingsComponent,
    WcWhatIfComponent,
    WcWrapUpComponent,
  ],
  templateUrl: './world-cup.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './world-cup.component.scss',
})
export class WorldCupComponent implements OnInit {
  private wc = inject(WorldCupService)
  private router = inject(Router)
  private cdr = inject(ChangeDetectorRef)
  private route = inject(ActivatedRoute)

  loading = true
  error: string | null = null
  bracketLoading = false

  latest: LatestResponse | null = null
  bracket: BracketResponse | null = null
  playedMatches: PlayedMatchesResponse | null = null

  private latestBracket: BracketResponse | null = null
  stageHistories: Partial<Record<HistoryStage, HistoryResponse>> = {}

  /** Which round the bracket shows on narrower screens (?round=). */
  bracketRound: BracketRound = 'final'

  reportCard: ReportCard | null = null
  scenarios: Scenarios | null = null
  retro: Retrospective | null = null
  /**
   * True from the moment an earlier snapshot is picked until its grades,
   * what-if matches and wrap-up answer. The last snapshot's are still held
   * then, and must not be shown under the new date.
   */
  analyticsLoading = false
  private latestReportCard: ReportCard | null = null
  private latestScenarios: Scenarios | null = null
  private latestRetro: Retrospective | null = null

  // What each tab remembers lives here, so it survives a change of tab or
  // snapshot: the side picked in each what-if match, the open match lists,
  // the chart tables, the stage charted and the standings order.
  scenarioPick: ReadonlyMap<number, string> = new Map()
  showReceipts = false
  oddsTableOpen = false
  gradesTableOpen = false
  showLockedMatches = false
  showAllTeams = false
  selectedHistoryStage: HistoryStage = 'winner'
  standingsSort: StandingsSort = { key: 'winner_pct', asc: false }

  private historyIndex = new Map<string, Map<string, Partial<Record<HistoryStage, number>>>>()
  private dateLockMap = new Map<string, number>()

  availableDates: string[] = []
  dateOptions: Array<{ value: string; label: string }> = []
  selectedDate = ''

  /** The standings for the picked snapshot, before sorting. */
  leaderboard: TeamRow[] = []
  /** Change in championship odds since the previous snapshot, by team. */
  deltaMap: ReadonlyMap<string, number> = new Map()

  lockedMatchesForDate: EnrichedMatch[] = []

  /**
   * The open tab, by slug, so it can live in the URL (?tab=bracket). The
   * first tab is Wrap-up once the tournament is complete and Standings for
   * earlier snapshots; a slug whose tab is not shown falls back to it.
   */
  tabSlug = 'wrap-up'
  private enrichedMatches: EnrichedMatch[] = []

  constructor() {
    const seo = inject(SeoService)

    seo.setPage({
      title: 'World Cup 2026 Predictions and Final Results | Bishal Regmi',
      path: '/world-cup',
      image: '/assets/og/world-cup.jpg',
      description:
        "Final results of a 2026 World Cup forecast rerun daily: Spain, the pre-kickoff favorite, won. The model's report card and every daily snapshot.",
      socialDescription:
        'Calibrated XGBoost + Monte Carlo forecasts for the 2026 FIFA World Cup, rerun daily ' +
        "through the tournament: final results, the model's report card, and every daily snapshot.",
      breadcrumbs: [
        { name: 'Projects', path: '/project' },
        { name: 'World Cup 2026 Prediction Engine', path: '/project/world-cup-prediction' },
        { name: 'Final results', path: '/world-cup' },
      ],
    })
  }

  ngOnInit(): void {
    const nil = of(null as HistoryResponse | null)
    const h = (stage: HistoryStage) => this.wc.getHistory({ stage }).pipe(catchError(() => nil))

    forkJoin({
      latest: this.wc.getLatest({ limit: 48 }),
      bracket: this.wc.getBracket(),
      played: this.wc.getPlayedMatches(),
      report: this.wc.getReportCard().pipe(catchError(() => of(null as ReportCardResponse | null))),
      whatIf: this.wc.getScenarios().pipe(catchError(() => of(null as ScenariosResponse | null))),
      wrapUp: this.wc
        .getRetrospective()
        .pipe(catchError(() => of(null as RetrospectiveResponse | null))),
      hWinner: h('winner'),
      hFinal: h('final'),
      hSF: h('sf'),
      hQF: h('qf'),
      hR16: h('r16'),
      hR32: h('r32'),
    }).subscribe({
      next: ({
        latest,
        bracket,
        played,
        report,
        whatIf,
        wrapUp,
        hWinner,
        hFinal,
        hSF,
        hQF,
        hR16,
        hR32,
      }) => {
        this.latest = latest
        this.latestBracket = bracket
        this.bracket = bracket
        this.playedMatches = played
        this.latestReportCard = report?.report_card ?? null
        this.latestScenarios = whatIf?.scenarios ?? null
        this.latestRetro = wrapUp?.retrospective ?? null
        this.reportCard = this.latestReportCard
        this.scenarios = this.latestScenarios
        this.retro = this.latestRetro

        const histories: Partial<Record<HistoryStage, HistoryResponse>> = {}
        if (hWinner) histories.winner = hWinner
        if (hFinal) histories.final = hFinal
        if (hSF) histories.sf = hSF
        if (hQF) histories.qf = hQF
        if (hR16) histories.r16 = hR16
        if (hR32) histories.r32 = hR32
        this.stageHistories = histories

        this.buildHistoryIndex(histories)
        this.enrichedMatches = enrichPlayedMatches(played, bracket)

        if (this.availableDates.length > 0) {
          this.selectedDate = this.availableDates[0]
        }
        const query = this.route.snapshot.queryParamMap
        const date = query.get('date')
        if (date && this.availableDates.includes(date)) this.selectedDate = date
        this.tabSlug = query.get('tab') ?? this.tabSlug
        const round = query.get('round') as BracketRound | null
        if (round && BRACKET_ROUNDS.some((r) => r.key === round)) this.bracketRound = round
        this.rebuildLeaderboard()
        this.rebuildLockedMatchesForDate()

        this.loading = false
        this.cdr.markForCheck()
        if (!this.isLatestDate) this.onDateChange()
      },
      error: (err) => {
        this.loading = false
        this.error =
          err?.error?.detail ??
          err?.message ??
          'Could not load predictions. The backend may still be warming up.'
        this.cdr.markForCheck()
      },
    })
  }

  // Snapshot date selection

  get isLatestDate(): boolean {
    return !this.availableDates.length || this.selectedDate === this.availableDates[0]
  }

  get lockedCountForDate(): number {
    return this.dateLockMap.get(this.selectedDate) ?? 0
  }

  // Performance grading and what-if conditionals only make sense once the
  // knockout field is set, i.e. all 72 group matches are locked in the
  // selected snapshot.
  get analyticsUnlocked(): boolean {
    const locked = this.isLatestDate
      ? (this.latest?.run.n_played_matches_locked ?? this.lockedCountForDate)
      : this.lockedCountForDate
    return locked >= 72
  }

  /**
   * Whether the picked snapshot is the finished tournament. Only the last one
   * can be, so an earlier date never counts, even while the last snapshot's
   * wrap-up is still held because its own has not answered yet.
   */
  get complete(): boolean {
    return this.isLatestDate && !!this.retro?.complete
  }

  /**
   * The bracket to draw: the one held, unless it belongs to another snapshot.
   * After an earlier date is picked the last bracket is still held until the
   * new one answers, or for good if it never does.
   */
  get bracketForDate(): BracketResponse | null {
    const held = this.bracket
    if (!held) return null
    return this.isLatestDate || held.as_of_date === this.selectedDate ? held : null
  }

  get hasScenarios(): boolean {
    return (this.scenarios?.matches.length ?? 0) > 0
  }

  onDateChange(): void {
    this.rebuildLeaderboard()
    this.rebuildLockedMatchesForDate()
    if (this.isLatestDate) {
      this.bracketLoading = false
      this.analyticsLoading = false
      if (this.latestBracket) {
        this.bracket = this.latestBracket
      }
      this.applyAnalytics(this.latestReportCard, this.latestScenarios, this.latestRetro)
    } else {
      this.analyticsLoading = true
      this.fetchHistoricalBracket()
      this.fetchHistoricalAnalytics()
    }
    this.writeUrl()
  }

  /** The button that calls this goes away with it, so focus moves to the picker. */
  resetToLatest(): void {
    if (this.availableDates.length > 0) {
      this.selectedDate = this.availableDates[0]
      this.onDateChange()
      document.getElementById('snapshot-date')?.focus()
    }
  }

  private fetchHistoricalBracket(): void {
    const date = this.selectedDate
    this.bracketLoading = true
    this.wc.getBracket({ as_of_date: date }).subscribe({
      next: (b) => {
        // A late answer for a date that is no longer picked is dropped.
        if (date !== this.selectedDate) return
        this.bracket = b
        this.bracketLoading = false
        this.cdr.markForCheck()
      },
      error: () => {
        if (date !== this.selectedDate) return
        this.bracketLoading = false
        this.cdr.markForCheck()
      },
    })
  }

  private fetchHistoricalAnalytics(): void {
    const date = this.selectedDate
    forkJoin({
      report: this.wc
        .getReportCard({ as_of_date: date })
        .pipe(catchError(() => of(null as ReportCardResponse | null))),
      whatIf: this.wc
        .getScenarios({ as_of_date: date })
        .pipe(catchError(() => of(null as ScenariosResponse | null))),
      wrapUp: this.wc
        .getRetrospective({ as_of_date: date })
        .pipe(catchError(() => of(null as RetrospectiveResponse | null))),
    }).subscribe(({ report, whatIf, wrapUp }) => {
      // A slow response for a date the user has already navigated away
      // from must not clobber the current view.
      if (this.selectedDate !== date) return
      this.analyticsLoading = false
      this.applyAnalytics(
        report?.report_card ?? null,
        whatIf?.scenarios ?? null,
        wrapUp?.retrospective ?? null
      )
      // Which tabs exist depends on this snapshot's data, so the tab in the
      // URL can only be settled now (the What-if tab shows up here).
      this.writeUrl()
      this.cdr.markForCheck()
    })
  }

  private applyAnalytics(
    reportCard: ReportCard | null,
    scenarios: Scenarios | null,
    retro: Retrospective | null
  ): void {
    this.reportCard = reportCard
    this.scenarios = scenarios
    this.retro = retro
    this.scenarioPick = new Map()
  }

  private rebuildLeaderboard(): void {
    if (!this.latest) return

    if (this.isLatestDate || !this.historyIndex.has(this.selectedDate)) {
      this.leaderboard = [...this.latest.leaderboard]
      this.deltaMap = new Map()
      // The change column is gone on the latest snapshot; fall back if it was active.
      if (this.standingsSort.key === 'delta') {
        this.standingsSort = { ...this.standingsSort, key: 'winner_pct' }
      }
      return
    }

    const dateData = this.historyIndex.get(this.selectedDate)!
    const rows: TeamRow[] = this.latest.leaderboard.map((base) => {
      const sv = dateData.get(base.team) ?? {}
      return {
        team: base.team,
        winner_pct: sv.winner ?? 0,
        final_pct: sv.final ?? 0,
        sf_pct: sv.sf ?? 0,
        qf_pct: sv.qf ?? 0,
        r16_pct: sv.r16 ?? 0,
        r32_pct: sv.r32 ?? 0,
        elo: base.elo,
      }
    })
    this.leaderboard = rows

    const deltas = new Map<string, number>()
    const curIdx = this.availableDates.indexOf(this.selectedDate)
    const prevDate = this.availableDates[curIdx + 1]
    if (prevDate) {
      const prevData = this.historyIndex.get(prevDate)
      for (const row of rows) {
        const prev = prevData?.get(row.team)?.winner ?? 0
        const delta = row.winner_pct - prev
        if (Math.abs(delta) > 0.005) deltas.set(row.team, delta)
      }
    }
    this.deltaMap = deltas
  }

  private rebuildLockedMatchesForDate(): void {
    const dated = this.selectedDate
      ? this.enrichedMatches.filter((m) => m.match_date <= this.selectedDate)
      : this.enrichedMatches
    // A snapshot made during a match day had not locked that day's later
    // matches. The list runs oldest first, so the snapshot's own count ends it.
    const locked = this.lockedCountForDate
    this.lockedMatchesForDate = locked > 0 && locked < dated.length ? dated.slice(0, locked) : dated
  }

  // History index

  private buildHistoryIndex(histories: Partial<Record<HistoryStage, HistoryResponse>>): void {
    const dateSet = new Set<string>()

    for (const [stage, resp] of Object.entries(histories) as [HistoryStage, HistoryResponse][]) {
      if (!resp) continue
      for (const series of resp.series) {
        for (const pt of series.points) {
          dateSet.add(pt.as_of_date)
          // Points arrive ordered oldest run first, so the last write per
          // date reflects the most recent run, matching the stage values
          // below which also keep the last point.
          this.dateLockMap.set(pt.as_of_date, pt.n_played_matches_locked)
          let dateMap = this.historyIndex.get(pt.as_of_date)
          if (!dateMap) {
            dateMap = new Map()
            this.historyIndex.set(pt.as_of_date, dateMap)
          }
          let teamData = dateMap.get(series.team)
          if (!teamData) {
            teamData = {}
            dateMap.set(series.team, teamData)
          }
          teamData[stage] = pt.value
        }
      }
    }

    this.availableDates = [...dateSet].sort().reverse()
    this.dateOptions = this.availableDates.map((d) => {
      const locked = this.dateLockMap.get(d) ?? 0
      const day = new Date(`${d}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
      return { value: d, label: `${day}, ${locked} of ${TOTAL_MATCHES} played` }
    })
  }

  // Tabs

  /** The tabs shown for the selected snapshot, in order. */
  get tabs(): { slug: string; label: string }[] {
    const complete = this.complete
    const tabs = [
      complete ? { slug: 'wrap-up', label: 'Wrap-up' } : { slug: 'standings', label: 'Standings' },
      { slug: 'bracket', label: 'Bracket' },
      { slug: 'odds', label: 'Odds over time' },
    ]
    if (this.analyticsUnlocked) tabs.push({ slug: 'grades', label: 'Model grades' })
    if (!complete && this.analyticsUnlocked && this.hasScenarios) {
      tabs.push({ slug: 'what-if', label: 'What-if' })
    }
    return tabs
  }

  get selectedTabIndex(): number {
    return Math.max(
      0,
      this.tabs.findIndex((t) => t.slug === this.tabSlug)
    )
  }

  onTabIndexChange(index: number): void {
    const slug = this.tabs[index]?.slug
    if (!slug || slug === this.tabSlug) return
    this.tabSlug = slug
    this.writeUrl()
  }

  /** The model's favorite before kickoff, shown with the champion. */
  get favoritePick(): { team: string; pct: number } | null {
    const v = this.retro?.verdict
    return v?.pre_tournament_favorite && v.pre_tournament_favorite_pct != null
      ? { team: v.pre_tournament_favorite, pct: v.pre_tournament_favorite_pct }
      : null
  }

  /** The champion's title odds in the last snapshot before the final. */
  get finalEvePct(): number | null {
    const champion = this.retro?.podium?.champion
    if (!champion) return null
    return this.historyIndex.get(this.availableDates[1])?.get(champion)?.winner ?? null
  }

  /** The team with the highest title odds in the snapshot the bracket is from. */
  get topOdds(): { team: string; pct: number } | null {
    // While a newly picked snapshot loads, the bracket is still the last one's.
    if (!this.leaderboard.length || this.bracket?.as_of_date !== this.selectedDate) return null
    const top = this.leaderboard.reduce((a, b) => (b.winner_pct > a.winner_pct ? b : a))
    return { team: top.team, pct: top.winner_pct }
  }

  onRoundChange(round: BracketRound): void {
    this.bracketRound = round
    this.writeUrl()
  }

  // Only what differs from the default view goes in the URL.
  private writeUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        tab: this.selectedTabIndex === 0 ? null : this.tabs[this.selectedTabIndex].slug,
        date: this.isLatestDate ? null : this.selectedDate,
        round: this.bracketRound === 'final' ? null : this.bracketRound,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    })
  }
}
