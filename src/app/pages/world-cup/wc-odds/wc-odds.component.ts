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
import { FormsModule } from '@angular/forms'
import { HistoryResponse, HistoryStage } from '../../../services/world-cup.service'
import { AXIS_COLOR, Chart, GRID_COLOR } from '../wc-chart'
import { ChartTable, WcChartTableComponent } from '../wc-chart-table/wc-chart-table.component'
import { pct, shortDay } from '../wc-format'

// Six colors that stay apart under the common color-vision deficiencies
// (adapted from Okabe-Ito, lightened for the dark background). Each line also
// has its own dash pattern, so color is never the only key to the legend.
const LINES: { color: string; dash: number[] }[] = [
  { color: '#f0c040', dash: [] },
  { color: '#56b4e9', dash: [8, 4] },
  { color: '#ff7a45', dash: [2, 3] },
  { color: '#2ec4a0', dash: [10, 3, 2, 3] },
  { color: '#e58fc7', dash: [5, 3] },
  { color: '#e4e4ec', dash: [14, 4] },
]

export const STAGE_LABELS: Record<HistoryStage, string> = {
  winner: 'Championship',
  final: 'Final',
  sf: 'Semi-finals',
  qf: 'Quarter-finals',
  r16: 'Round of 16',
  r32: 'Round of 32',
}

/** One stage's history as chart lines, with the same data as text and as a table. */
function historyView(history: HistoryResponse | undefined, stageLabel: string) {
  if (!history) return null

  const dateSet = new Set<string>()
  for (const s of history.series) for (const p of s.points) dateSet.add(p.as_of_date)
  const labels = [...dateSet].sort()

  // At the end every team is at 0 or 100, so ties go to the higher average
  // over all snapshots: the teams that were in the race the longest.
  const series = history.series
    .map(({ team, points }) => {
      const byDate = new Map(points.map((p) => [p.as_of_date, p.value]))
      const data = labels.map((d) => byDate.get(d) ?? null)
      const values = data.filter((v) => v !== null)
      const mean = values.reduce((sum, v) => sum + v, 0) / (values.length || 1)
      return { team, data, last: values.at(-1) ?? 0, mean }
    })
    .sort((x, y) => y.last - x.last || y.mean - x.mean)
    .slice(0, LINES.length)
  const datasets = series.map(({ team, data }, i) => {
    return {
      label: team,
      data,
      borderColor: LINES[i].color,
      backgroundColor: LINES[i].color,
      borderDash: LINES[i].dash,
      borderWidth: 2,
      pointRadius: 2,
      tension: 0.2,
      spanGaps: true,
    }
  })

  const highest = series[0]?.last ?? 0
  const leaders = series.filter((s) => s.last === highest).map((s) => s.team)
  const ending =
    leaders.length > 1
      ? `${leaders.slice(0, -1).join(', ')} and ${leaders.at(-1)} end level at ${highest.toFixed(1)}%.`
      : `${leaders[0]} ends highest at ${highest.toFixed(1)}%.`
  const summary =
    `Line chart of ${stageLabel} probability for ${datasets.length} teams across ` +
    `${labels.length} snapshots, ${labels[0]} to ${labels[labels.length - 1]}. ` +
    (leaders.length ? ending : '')
  const table: ChartTable = {
    caption: `${stageLabel} probability (%) by snapshot date`,
    columns: datasets.map((d) => d.label),
    rows: labels.map((date, i) => ({ label: date, values: datasets.map((d) => d.data[i]) })),
  }

  return { labels, datasets, stageLabel, summary, table }
}

/** How the leading teams' odds of reaching a stage moved across the daily runs. */
@Component({
  selector: 'app-wc-odds',
  imports: [FormsModule, WcChartTableComponent],
  templateUrl: './wc-odds.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './wc-odds.component.scss',
})
export class WcOddsComponent {
  readonly histories = input.required<Partial<Record<HistoryStage, HistoryResponse>>>()
  /** Two-way, so the picked stage survives a change of tab. */
  readonly stage = model<HistoryStage>('winner')
  /** Two-way: whether "View as table" is open. */
  readonly tableOpen = model(false)

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas')

  readonly stageOptions: { value: HistoryStage; label: string }[] = [
    { value: 'winner', label: 'Championship' },
    { value: 'final', label: 'Final' },
    { value: 'sf', label: 'Semi-finals' },
    { value: 'qf', label: 'Quarter-finals' },
    { value: 'r16', label: 'Round of 16' },
    { value: 'r32', label: 'Round of 32' },
  ]

  readonly stageLabels = STAGE_LABELS

  /** The chart's lines, plus a text summary and a table of the same data. */
  readonly view = computed(() =>
    historyView(this.histories()[this.stage()], STAGE_LABELS[this.stage()])
  )

  private chart: Chart | null = null

  constructor() {
    // The tab's content is created when the tab opens, so the canvas is on
    // screen and sized by the time this draws.
    afterRenderEffect(() => {
      const view = this.view()
      const ctx = this.canvas()?.nativeElement.getContext('2d')
      if (!view || !ctx) return

      this.chart?.destroy()
      this.chart = new Chart(ctx, {
        type: 'line',
        data: { labels: view.labels, datasets: view.datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            // The legend is a list in the page, above the chart.
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: ([item]) => shortDay(view.labels[item.dataIndex]),
                label: (c) => ` ${c.dataset.label}: ${pct(c.raw as number)}`,
              },
            },
          },
          scales: {
            x: {
              // Skips dates that would touch, so narrow screens show fewer.
              ticks: {
                color: AXIS_COLOR,
                maxRotation: 0,
                autoSkipPadding: 16,
                callback: (_, i) => shortDay(view.labels[i]),
              },
              grid: { color: GRID_COLOR },
            },
            y: {
              ticks: { color: AXIS_COLOR, callback: (v) => `${v}%` },
              grid: { color: GRID_COLOR },
              title: {
                display: true,
                text: `${view.stageLabel} %`,
                color: AXIS_COLOR,
              },
            },
          },
        },
      })
    })

    inject(DestroyRef).onDestroy(() => this.chart?.destroy())
  }
}
