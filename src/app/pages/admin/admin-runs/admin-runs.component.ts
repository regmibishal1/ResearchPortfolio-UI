import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core'
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { ManageService, StocksRunRow } from '../../../services/manage.service'
import { ToastService } from '../../../shared/toast/toast.service'
import { Section, describe } from '../section'
import { SectionStatusComponent } from '../section-status/section-status.component'
import { Snapshots } from '../snapshots'

type RunKind = 'worldcup' | 'stocks'

/** Every stored snapshot, with a confirmed delete. */
@Component({
  selector: 'app-admin-runs',
  imports: [DatePipe, DecimalPipe, NgTemplateOutlet, SectionStatusComponent],
  templateUrl: './admin-runs.component.html',
  styleUrl: './admin-runs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRunsComponent {
  private manage = inject(ManageService)
  private toasts = inject(ToastService)

  readonly snapshots = inject(Snapshots)
  readonly stocksRuns = new Section<{ runs: StocksRunRow[] }>()

  constructor() {
    this.refresh()
  }

  refresh(): void {
    this.snapshots.load()
    this.stocksRuns.load(this.manage.stocksRuns())
  }

  readonly confirming = signal<{ kind: RunKind; id: number } | null>(null)
  readonly deleting = signal(false)

  isConfirming(kind: RunKind, id: number): boolean {
    const target = this.confirming()
    return target?.kind === kind && target.id === id
  }

  askDelete(kind: RunKind, id: number): void {
    this.confirming.set({ kind, id })
  }

  cancelDelete(): void {
    this.confirming.set(null)
  }

  deleteRun(kind: RunKind, run: { id: number; as_of_date: string; label?: string | null }): void {
    this.deleting.set(true)
    this.manage.deleteRun(kind, run.id).subscribe({
      next: () => {
        this.deleting.set(false)
        this.confirming.set(null)
        const name = run.as_of_date + (run.label ? ` (${run.label})` : '')
        this.toasts.show(`Deleted the ${name} snapshot.`)
        if (kind === 'worldcup') {
          this.snapshots.forget(run.id)
          this.snapshots.load()
        } else {
          this.stocksRuns.load(this.manage.stocksRuns())
        }
      },
      error: (err: unknown) => {
        this.deleting.set(false)
        this.toasts.show(describe(err), 6000)
      },
    })
  }
}
