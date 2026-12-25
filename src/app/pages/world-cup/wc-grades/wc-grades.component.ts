import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core'
import { DatePipe, DecimalPipe, KeyValuePipe } from '@angular/common'
import { ReportCard } from '../../../services/world-cup.service'
import { AXIS_COLOR, Chart, GRID_COLOR } from '../wc-chart'
import { ChartTable, WcChartTableComponent } from '../wc-chart-table/wc-chart-table.component'
import { accuracyPct } from '../wc-format'

/** The calibration bins as chart labels, with the same data as text and as a table. */
function calibrationView(card: ReportCard | null) {
  const bins = card?.calibration
  if (!bins?.length) return null

  const labels = bins.map((b) => `${Math.round(b.lo * 100)}-${Math.round(b.hi * 100)}%`)
  const summary =
    `Line chart comparing how often the favorite actually won with the model's predicted ` +
    `probability, across ${bins.length} probability bins. Points on the dashed line mean ` +
    `the predictions were well calibrated.`
  const table: ChartTable = {
    caption: 'Predicted and observed favorite win rate (%) by probability bin',
    columns: ['Predicted', 'Observed', 'Matches'],
    rows: bins.map((b, i) => ({
      label: labels[i],
      values: [b.predicted * 100, b.observed * 100, b.n],
    })),
  }

  return { bins, labels, summary, table }
}

/** Every played match graded against a prediction built from earlier matches only. */
@Component({
  selector: 'app-wc-grades',
  imports: [DatePipe, DecimalPipe, KeyValuePipe, WcChartTableComponent],
  templateUrl: './wc-grades.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-grades.component.scss',
})
export class WcGradesComponent {
  readonly reportCard = input<ReportCard | null>(null)
  /** Two-way, so the match list stays open across a change of tab or snapshot. */
  readonly showReceipts = model(false)
  /** Two-way: whether "View as table" is open under the calibration chart. */
  readonly tableOpen = model(false)

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas')

  readonly accuracyPct = accuracyPct

  /** The calibration chart's data, plus a text summary and a table of it. */
  readonly view = computed(() => calibrationView(this.reportCard()))

  private chart: Chart | null = null

  constructor() {
    // The tab's content is created when the tab opens, so the canvas is on
    // screen and sized by the time this draws.
    afterRenderEffect(() => {
      const view = this.view()
      const ctx = this.canvas()?.nativeElement.getContext('2d')

      this.chart?.destroy()
      this.chart = null
      if (!view || !ctx) return

      const { bins, labels } = view
      this.chart = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Favorite win rate (observed)',
              data: bins.map((b) => b.observed * 100),
              borderColor: '#4ade80',
              backgroundColor: '#4ade80',
              borderWidth: 2,
              pointRadius: 4,
              tension: 0.15,
            },
            {
              label: 'Predicted (perfect calibration)',
              data: bins.map((b) => b.predicted * 100),
              borderColor: AXIS_COLOR,
              backgroundColor: AXIS_COLOR,
              borderWidth: 2,
              borderDash: [4, 4],
              pointRadius: 3,
              tension: 0.15,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: '#f0f0f5', boxWidth: 12, font: { size: 11 } },
            },
            tooltip: {
              callbacks: {
                label: (c) => {
                  const bin = bins[c.dataIndex]
                  return ` ${c.dataset.label}: ${(c.raw as number).toFixed(1)}% (${bin.n} matches)`
                },
              },
            },
          },
          scales: {
            x: {
              ticks: { color: AXIS_COLOR },
              grid: { color: GRID_COLOR },
              title: { display: true, text: 'Predicted probability', color: AXIS_COLOR },
            },
            y: {
              min: 0,
              max: 100,
              ticks: { color: AXIS_COLOR, callback: (v) => `${v}%` },
              grid: { color: GRID_COLOR },
              title: { display: true, text: 'Observed frequency', color: AXIS_COLOR },
            },
          },
        },
      })
    })

    inject(DestroyRef).onDestroy(() => this.chart?.destroy())
  }
}
