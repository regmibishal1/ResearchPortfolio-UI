import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { DatePipe, DecimalPipe } from '@angular/common'
import { ApiHealth, ManageService } from '../../../services/manage.service'
import { Section } from '../section'
import { SectionStatusComponent } from '../section-status/section-status.component'

/** Request counts and recent server errors of the public API. */
@Component({
  selector: 'app-admin-health',
  imports: [DatePipe, DecimalPipe, SectionStatusComponent],
  templateUrl: './admin-health.component.html',
  styleUrl: './admin-health.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminHealthComponent {
  private manage = inject(ManageService)

  readonly health = new Section<ApiHealth>()

  constructor() {
    this.refresh()
  }

  refresh(): void {
    this.health.load(this.manage.health())
  }

  /** Bar height for one hour, as a share of the busiest hour. */
  barHeight(hour: { ok: number; client_errors: number; server_errors: number }): number {
    const hours = this.health.data()?.hourly ?? []
    const most = Math.max(1, ...hours.map((h) => h.ok + h.client_errors + h.server_errors))
    return ((hour.ok + hour.client_errors + hour.server_errors) / most) * 100
  }

  hourlySummary(): string {
    const hours = this.health.data()?.hourly ?? []
    const total = hours.reduce((sum, h) => sum + h.ok + h.client_errors + h.server_errors, 0)
    const errors = hours.reduce((sum, h) => sum + h.server_errors, 0)
    return `Requests per hour over the last 24 hours: ${total} in all, ${errors} server errors.`
  }
}
