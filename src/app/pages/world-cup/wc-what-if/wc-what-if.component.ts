import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core'
import { DecimalPipe } from '@angular/common'
import { Scenarios, TeamRow } from '../../../services/world-cup.service'
import { pct } from '../wc-format'

/** Championship odds for each upcoming match, conditional on who wins it. */
@Component({
  selector: 'app-wc-what-if',
  imports: [DecimalPipe],
  templateUrl: './wc-what-if.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-what-if.component.scss',
})
export class WcWhatIfComponent {
  readonly scenarios = input<Scenarios | null>(null)
  /** The odds in the picked snapshot; each row's change is measured against them. */
  readonly baseline = input<TeamRow[]>([])
  /** The side picked in each match, by its place in the list. Two-way, so
   *  the picks survive a change of tab. A match with no pick shows its first team. */
  readonly picks = model<ReadonlyMap<number, string>>(new Map())

  readonly pct = pct

  // Built once per change: a template-bound method returning fresh arrays
  // would put the list into an endless rebuild-recheck cycle that pins the page.
  readonly views = computed(() => {
    const base = new Map(this.baseline().map((r) => [r.team, r.winner_pct]))
    const picks = this.picks()
    return (this.scenarios()?.matches ?? []).map((m, i) => {
      const pick = picks.get(i) ?? m.teams[0]
      return {
        round: m.round,
        teams: m.teams,
        pWin: m.p_win,
        pick,
        rows: (m.if_wins[pick] ?? []).map((e) => ({
          team: e.team,
          winner_pct: e.winner_pct,
          delta: e.winner_pct - (base.get(e.team) ?? 0),
        })),
      }
    })
  })

  pickSide(i: number, team: string): void {
    this.picks.set(new Map(this.picks()).set(i, team))
  }
}
