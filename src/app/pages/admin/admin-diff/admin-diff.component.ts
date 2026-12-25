import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { DecimalPipe } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { SectionStatusComponent } from '../section-status/section-status.component'
import { Snapshots, runLabel } from '../snapshots'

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

  readonly runLabel = runLabel
}
