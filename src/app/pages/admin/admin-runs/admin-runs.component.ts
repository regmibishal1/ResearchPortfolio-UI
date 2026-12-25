import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  inject,
  signal,
} from '@angular/core'
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { ManageService, StocksRunRow } from '../../../services/manage.service'
import { ToastService } from '../../../shared/toast/toast.service'
import { focusAfterRender } from '../focus'
import { Section, describeError } from '../section'
import { SectionStatusComponent } from '../section-status/section-status.component'
import { Snapshots, runLabel } from '../snapshots'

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
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private injector = inject(Injector)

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

  // Focus follows the buttons: to Cancel when the question appears, back to
  // Delete when it is withdrawn, and to the table once the row is gone.
  askDelete(kind: RunKind, id: number): void {
    this.confirming.set({ kind, id })
    this.focus('.confirm .btn-secondary')
  }

  cancelDelete(): void {
    const target = this.confirming()
    this.confirming.set(null)
    if (target) this.focus(`[data-delete="${target.kind}-${target.id}"]`)
  }

  private focus(selector: string): void {
    focusAfterRender(this.host, selector, this.injector)
  }

  deleteRun(kind: RunKind, run: { id: number; as_of_date: string; label?: string | null }): void {
    this.deleting.set(true)
    this.manage.deleteRun(kind, run.id).subscribe({
      next: () => {
        this.deleting.set(false)
        this.confirming.set(null)
        this.toasts.show(`Deleted the ${runLabel(run)} snapshot.`)
        this.focus(`[data-runs="${kind}"]`)
        if (kind === 'worldcup') {
          this.snapshots.forget(run.id)
          this.snapshots.load()
        } else {
          this.stocksRuns.load(this.manage.stocksRuns())
        }
      },
      error: (err: unknown) => {
        this.deleting.set(false)
        this.toasts.show(describeError(err), 6000)
      },
    })
  }
}
