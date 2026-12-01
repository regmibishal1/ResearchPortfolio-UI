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

  readonly pct = pct
  readonly accuracyPct = accuracyPct
}
