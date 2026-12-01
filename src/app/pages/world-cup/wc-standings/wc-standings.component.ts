import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core'
import { DatePipe, DecimalPipe } from '@angular/common'
import { TeamRow } from '../../../services/world-cup.service'
import { pct } from '../wc-format'

/** Standings columns that can be sorted. 'delta' is the change since the
 *  previous snapshot, which only exists on earlier snapshots. */
export type StandingsSortKey =
  | 'team'
  | 'winner_pct'
  | 'delta'
  | 'final_pct'
  | 'sf_pct'
  | 'qf_pct'
  | 'r16_pct'
  | 'r32_pct'
  | 'elo'

export interface StandingsSort {
  key: StandingsSortKey
  asc: boolean
}

/** Only the team name reads better ascending; probabilities lead with the top. */
const TEXT_COLUMNS: ReadonlySet<StandingsSortKey> = new Set<StandingsSortKey>(['team'])

/** The standings table: every team's odds of reaching each stage, sortable by column. */
@Component({
  selector: 'app-wc-standings',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './wc-standings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-standings.component.scss',
})
export class WcStandingsComponent {
  readonly rows = input.required<TeamRow[]>()
  /** Change in championship odds since the previous snapshot, by team. */
  readonly deltas = input<ReadonlyMap<string, number>>(new Map())
  /** Whether the tournament is over in this snapshot. */
  readonly complete = input(false)
  /** Whether this is the final snapshot; earlier ones add the change column. */
  readonly latest = input(true)
  readonly asOf = input('')
  readonly lockedCount = input(0)
  /** Two-way, so the order survives a change of tab or snapshot. */
  readonly sort = model<StandingsSort>({ key: 'winner_pct', asc: false })
  readonly showAll = model(false)

  /** The table shows this many teams until "Show all" is pressed. */
  readonly preview = 8

  /** Columns in order; the change column shows for earlier snapshots only. */
  readonly columns: { key: StandingsSortKey; label: string }[] = [
    { key: 'team', label: 'Team' },
    { key: 'winner_pct', label: 'Winner' },
    { key: 'delta', label: 'Change' },
    { key: 'final_pct', label: 'Final' },
    { key: 'sf_pct', label: 'Semi' },
    { key: 'qf_pct', label: 'QF' },
    { key: 'r16_pct', label: 'R16' },
    { key: 'r32_pct', label: 'R32' },
    { key: 'elo', label: 'Elo' },
  ]

  readonly pct = pct

  readonly sorted = computed(() => {
    const { key, asc } = this.sort()
    const deltas = this.deltas()
    const dir = asc ? 1 : -1
    const value = (row: TeamRow): number | string => {
      if (key === 'delta') return deltas.get(row.team) ?? 0
      if (key === 'team') return row.team
      return row[key]
    }
    return [...this.rows()].sort((a, b) => {
      const av = value(a)
      const bv = value(b)
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
      return String(av).localeCompare(String(bv)) * dir
    })
  })

  readonly visible = computed(() =>
    this.showAll() ? this.sorted() : this.sorted().slice(0, this.preview)
  )

  /** Click a column header to sort by it; click the active column to reverse. */
  sortBy(key: StandingsSortKey): void {
    const current = this.sort()
    this.sort.set(
      current.key === key ? { key, asc: !current.asc } : { key, asc: TEXT_COLUMNS.has(key) }
    )
  }

  sortIcon(key: StandingsSortKey): string {
    const { key: active, asc } = this.sort()
    if (active !== key) return 'unfold_more'
    return asc ? 'arrow_upward' : 'arrow_downward'
  }

  ariaSort(key: StandingsSortKey): 'ascending' | 'descending' | 'none' {
    const { key: active, asc } = this.sort()
    if (active !== key) return 'none'
    return asc ? 'ascending' : 'descending'
  }
}
