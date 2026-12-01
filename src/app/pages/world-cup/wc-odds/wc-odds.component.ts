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
import { pct } from '../wc-format'

// Six colors that stay apart under the common color-vision deficiencies
// (adapted from Okabe-Ito, lightened for the dark background). Each line is
// also labelled with its team at its end, so color is never the only key.
const PALETTE = ['#f0c040', '#56b4e9', '#ff7a45', '#2ec4a0', '#e58fc7', '#e4e4ec']

// Draws each team's name at the end of its line.
const lineEndLabels = {
  id: 'lineEndLabels',
  afterDatasetsDraw(chart: Chart) {
    const { ctx } = chart
    ctx.save()
    ctx.font = "600 12px 'Inter Variable', sans-serif"
    ctx.textBaseline = 'middle'
    chart.data.datasets.forEach((ds, i) => {
      const values = ds.data as (number | null)[]
      let end = values.length - 1
      while (end >= 0 && values[end] === null) end--
      const last = chart.getDatasetMeta(i).data[end]
      if (!last) return
      ctx.fillStyle = String(ds.borderColor)
      ctx.fillText(String(ds.label), last.x + 8, last.y)
    })
    ctx.restore()
  },
}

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

  const lastOf = (points: { as_of_date: string; value: number }[]) =>
    [...points].sort((x, y) => x.as_of_date.localeCompare(y.as_of_date)).at(-1)?.value ?? 0
  const series = [...history.series]
    .sort((x, y) => lastOf(y.points) - lastOf(x.points))
    .slice(0, PALETTE.length)
  const datasets = series.map((s, i) => {
    const map = new Map(s.points.map((p) => [p.as_of_date, p.value]))
    return {
      label: s.team,
      data: labels.map((d) => map.get(d) ?? null),
      borderColor: PALETTE[i],
      backgroundColor: PALETTE[i],
      borderWidth: 2,
      pointRadius: 2,
      tension: 0.2,
      spanGaps: true,
    }
  })

  const lastValues = datasets.map((d) => d.data[d.data.length - 1] ?? 0)
  const leader = datasets[lastValues.indexOf(Math.max(...lastValues))]
  const summary =
    `Line chart of ${stageLabel} probability for ${datasets.length} teams across ` +
    `${labels.length} snapshots, ${labels[0]} to ${labels[labels.length - 1]}. ` +
    (leader ? `${leader.label} ends highest at ${Math.max(...lastValues).toFixed(1)}%.` : '')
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
        plugins: [lineEndLabels],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          // Room on the right for the team names at the line ends.
          layout: { padding: { right: 96 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (c) => ` ${c.dataset.label}: ${pct(c.raw as number)}`,
              },
            },
          },
          scales: {
            x: {
              ticks: { color: AXIS_COLOR, maxRotation: 0 },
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
