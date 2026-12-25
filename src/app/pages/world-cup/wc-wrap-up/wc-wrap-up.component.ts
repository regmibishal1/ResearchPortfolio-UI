import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { DatePipe, DecimalPipe } from '@angular/common'
import { Retrospective } from '../../../services/world-cup.service'
import { accuracyPct, pct } from '../wc-format'

/** How the model's calls held up, shown once the tournament is complete. */
@Component({
  selector: 'app-wc-wrap-up',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './wc-wrap-up.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-wrap-up.component.scss',
})
export class WcWrapUpComponent {
  readonly retro = input.required<Retrospective>()
  /**
   * The champion's odds in the last snapshot before the final, from the
   * history. The wrap-up's own figure is already rounded to two places
   * (60.949 arrives as 60.95) and would round up a second time.
   */
  readonly finalEvePct = input<number | null>(null)

  readonly pct = pct
  readonly accuracyPct = accuracyPct
}
