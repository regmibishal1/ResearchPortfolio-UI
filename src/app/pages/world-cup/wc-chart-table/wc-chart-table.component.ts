import { ChangeDetectionStrategy, Component, input, model } from '@angular/core'
import { DecimalPipe } from '@angular/common'

/** A chart's data as rows and columns, shown under the chart on request. */
export interface ChartTable {
  caption: string
  columns: string[]
  rows: { label: string; values: (number | null)[] }[]
}

/** A chart's data as a table, collapsed under the chart. */
@Component({
  selector: 'app-wc-chart-table',
  imports: [DecimalPipe],
  templateUrl: './wc-chart-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-chart-table.component.scss',
})
export class WcChartTableComponent {
  readonly table = input<ChartTable | null>(null)
  /** Heading of the first column, which holds each row's name. */
  readonly label = input('')
  /** Two-way, so the table stays open across a change of tab. */
  readonly open = model(false)

  onToggle(event: Event): void {
    this.open.set((event.target as HTMLDetailsElement).open)
  }
}
