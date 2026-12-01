import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core'
import { DatePipe } from '@angular/common'
import { EnrichedMatch, splitRoundGroups, winnerOf } from '../wc-matches'

/** The results locked into a snapshot, listed by round and day on request. */
@Component({
  selector: 'app-wc-played-matches',
  imports: [DatePipe],
  templateUrl: './wc-played-matches.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-played-matches.component.scss',
})
export class WcPlayedMatchesComponent {
  readonly matches = input.required<EnrichedMatch[]>()
  readonly lockedCount = input(0)
  /** Two-way, so the list stays open across a change of tab or snapshot. */
  readonly open = model(false)

  readonly sections = computed(() => {
    const { group, knockout } = splitRoundGroups(this.matches())
    return [
      { title: 'Group stage', rounds: group },
      { title: 'Knockout rounds', rounds: knockout },
    ]
  })

  readonly winnerOf = winnerOf

  matchKey(m: EnrichedMatch): string {
    return `${m.match_date}-${m.home_team}-${m.away_team}`
  }
}
