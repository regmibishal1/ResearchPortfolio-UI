import { Component, OnInit, ChangeDetectionStrategy, inject, signal } from '@angular/core'
import { DatePipe, DecimalPipe } from '@angular/common'
import { RouterModule } from '@angular/router'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { forkJoin } from 'rxjs'
import {
  HistoryResponse,
  LatestResponse,
  Retrospective,
  WorldCupService,
  stageReached,
} from '../../services/world-cup.service'
import { IconComponent } from '../icon/icon.component'

/** How many teams the card lists. */
const TOP = 5

interface Summary {
  /** Date of the first snapshot. */
  date: string
  played: number
  total: number
  rows: { team: string; pct: number; finish: string }[]
}

/** The first snapshot's highest title odds, next to how far each team got. */
function summarize(
  history: HistoryResponse,
  latest: LatestResponse,
  podium: Retrospective['podium']
): Summary {
  const dates = history.series.flatMap((s) => s.points.map((p) => p.as_of_date))
  const date = dates.reduce((a, b) => (b < a ? b : a), dates[0] ?? '')
  const finishes = new Map(latest.leaderboard.map((r) => [r.team, stageReached(r).label]))
  if (podium) {
    finishes.set(podium.champion, 'Champion')
    finishes.set(podium.runner_up, 'Runner-up')
    if (podium.third_place) finishes.set(podium.third_place, 'Third place')
  }
  const first = history.series.flatMap(({ team, points }) => {
    // Points run oldest first; a date's last one is its most recent run.
    const point = points.filter((p) => p.as_of_date === date).at(-1)
    return point ? [{ team, point }] : []
  })
  return {
    date,
    played: first[0]?.point.n_played_matches_locked ?? 0,
    total: latest.run.n_played_matches_locked,
    rows: first
      .sort((a, b) => b.point.value - a.point.value)
      .slice(0, TOP)
      .map(({ team, point }) => ({ team, pct: point.value, finish: finishes.get(team) ?? '-' })),
  }
}

/**
 * Compact card embedded on the World Cup project detail page: the five teams
 * with the highest title odds in the first snapshot and how each finished.
 * Links to the full /world-cup page for the standings, bracket and charts.
 */
@Component({
  selector: 'app-world-cup-summary',
  imports: [IconComponent, RouterModule, MatProgressSpinnerModule, DatePipe, DecimalPipe],
  templateUrl: './world-cup-summary.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './world-cup-summary.component.scss',
})
export class WorldCupSummaryComponent implements OnInit {
  private wc = inject(WorldCupService)

  readonly loading = signal(true)
  readonly error = signal<string | null>(null)
  readonly data = signal<Summary | null>(null)

  ngOnInit(): void {
    forkJoin({
      history: this.wc.getHistory({ stage: 'winner' }),
      latest: this.wc.getLatest(),
      wrapUp: this.wc.getRetrospective(),
    }).subscribe({
      next: ({ history, latest, wrapUp }) => {
        this.data.set(summarize(history, latest, wrapUp.retrospective?.podium))
        this.loading.set(false)
      },
      error: (err) => {
        this.loading.set(false)
        this.error.set(
          err?.error?.detail ?? err?.message ?? 'Predictions are temporarily unavailable.'
        )
      },
    })
  }
}
