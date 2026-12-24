import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { DecimalPipe } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { WorldCupRunRow } from '../../../services/manage.service'
import { SectionStatusComponent } from '../section-status/section-status.component'
import { Snapshots } from '../snapshots'

/** How the World Cup odds moved between two snapshots. */
@Component({
  selector: 'app-admin-diff',
  imports: [DecimalPipe, FormsModule, SectionStatusComponent],
  templateUrl: './admin-diff.component.html',
  styleUrl: './admin-diff.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDiffComponent {
  readonly snapshots = inject(Snapshots)

  constructor() {
    this.snapshots.openDiff()
  }

  runLabel(run: WorldCupRunRow): string {
    return run.as_of_date + (run.label ? ` (${run.label})` : '')
  }
}
