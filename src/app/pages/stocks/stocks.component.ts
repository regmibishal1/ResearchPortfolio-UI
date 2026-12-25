import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
  inject,
  ChangeDetectorRef,
  viewChild,
  afterRenderEffect,
} from '@angular/core'
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common'
import { RouterModule } from '@angular/router'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { Title, Meta } from '@angular/platform-browser'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { forkJoin, of } from 'rxjs'
import { catchError } from 'rxjs/operators'
import {
  CompaniesResponse,
  CompanyDetailResponse,
  CompanyRow,
  LatestResponse,
  SectorRow,
  StocksService,
  TrackRecordResponse,
} from '../../services/stocks.service'
import { IconComponent, IconName } from '../../shared/icon/icon.component'
import { PROJECTS } from '../../data/projects'

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Legend,
  Tooltip
)

interface MetricCard {
  label: string
  value: string
  hint: string
}

/** Columns the company table can be sorted by. */
export type StockSortKey =
  'ticker' | 'sector' | 'sue' | 'predicted_vol' | 'exret_63' | 'sue_quintile'

/** Text columns read better ascending; metric columns lead with the top value. */
const STOCK_TEXT_COLUMNS: ReadonlySet<StockSortKey> = new Set(['ticker', 'sector'])

@Component({
  selector: 'app-stocks',
  imports: [
    IconComponent,
    CommonModule,
    RouterModule,
    MatProgressSpinnerModule,
    DatePipe,
    DecimalPipe,
  ],
  templateUrl: './stocks.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './stocks.component.scss',
})
export class StocksComponent implements OnInit, OnDestroy {
  private stocks = inject(StocksService)
  private cdr = inject(ChangeDetectorRef)

  // The canvas only enters the DOM once the loading gate flips. Drawing from
  // an effect on the query draws the chart once the element exists, instead
  // of racing change detection from the subscribe callback.
  private readonly trackCanvas = viewChild<ElementRef<HTMLCanvasElement>>('trackCanvas')

  loading = true
  error: string | null = null

  latest: LatestResponse | null = null
  sectors: SectorRow[] = []
  sectorMaxAbs = 1

  companies: CompanyRow[] = []
  selectedSector: string | null = null

  sortKey: StockSortKey = 'sue'
  sortAsc = false

  selectedTicker: string | null = null
  companyDetail: CompanyDetailResponse | null = null
  companyLoading = false
  /** Parts whose request failed, as opposed to answering with nothing in them. */
  companiesFailed = false
  companyFailed = false
  trackFailed = false

  /** The project page this demo belongs to, or the list while that page is not published. */
  readonly overview = PROJECTS.some((p) => p.id === 'edgar-signals')
    ? { link: ['/project', 'edgar-signals'], label: 'Project overview' }
    : { link: ['/project'], label: 'All projects' }

  trackRecord: TrackRecordResponse | null = null
  metricCards: MetricCard[] = []

  private chart: Chart | null = null

  constructor() {
    afterRenderEffect(() => {
      if (this.trackCanvas()) this.renderTrackChart()
    })

    const title = inject(Title)
    const meta = inject(Meta)

    title.setTitle('EDGAR Fundamentals Signals | Bishal Regmi')
    meta.updateTag({
      name: 'description',
      content:
        'Point-in-time earnings-surprise signals from SEC EDGAR filings across 11 sectors, ' +
        'with an honest walk-forward track record.',
    })
  }

  ngOnInit(): void {
    forkJoin({
      latest: this.stocks.getLatest(),
      companies: this.stocks
        .getCompanies({ limit: 400 })
        .pipe(catchError(() => of(null as CompaniesResponse | null))),
      track: this.stocks
        .getTrackRecord()
        .pipe(catchError(() => of(null as TrackRecordResponse | null))),
    }).subscribe({
      next: ({ latest, companies, track }) => {
        this.latest = latest
        this.sectors = [...latest.sectors].sort((a, b) => (b.mean_sue ?? 0) - (a.mean_sue ?? 0))
        this.sectorMaxAbs = Math.max(0.0001, ...this.sectors.map((s) => Math.abs(s.mean_sue ?? 0)))
        this.companies = companies?.companies ?? []
        this.trackRecord = track
        this.companiesFailed = !companies
        this.trackFailed = !track
        this.metricCards = this.buildMetricCards(latest)
        this.loading = false
        this.cdr.markForCheck()
      },
      error: () => {
        this.error = 'Could not load the latest snapshot. The data feed may not be seeded yet.'
        this.loading = false
        this.cdr.markForCheck()
      },
    })
  }

  ngOnDestroy(): void {
    this.chart?.destroy()
  }

  get visibleCompanies(): CompanyRow[] {
    const list = this.selectedSector
      ? this.companies.filter((c) => c.sector === this.selectedSector)
      : this.companies
    return [...list].sort((a, b) => this.compareRows(a, b))
  }

  /** Click a column header to sort by it; click the active column to reverse. */
  sortBy(key: StockSortKey): void {
    if (this.sortKey === key) {
      this.sortAsc = !this.sortAsc
    } else {
      this.sortKey = key
      this.sortAsc = STOCK_TEXT_COLUMNS.has(key)
    }
  }

  sortIcon(key: StockSortKey): IconName {
    if (this.sortKey !== key) return 'unfold_more'
    return this.sortAsc ? 'arrow_upward' : 'arrow_downward'
  }

  ariaSort(key: StockSortKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey !== key) return 'none'
    return this.sortAsc ? 'ascending' : 'descending'
  }

  private compareRows(a: CompanyRow, b: CompanyRow): number {
    const dir = this.sortAsc ? 1 : -1
    const av = a[this.sortKey]
    const bv = b[this.sortKey]
    // Missing values always sink to the bottom, regardless of direction.
    if (av === null && bv === null) return 0
    if (av === null) return 1
    if (bv === null) return -1
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv)) * dir
  }

  selectSector(sector: string): void {
    this.selectedSector = this.selectedSector === sector ? null : sector
  }

  selectCompany(ticker: string): void {
    if (this.selectedTicker === ticker) {
      this.selectedTicker = null
      this.companyDetail = null
      this.companyLoading = false
      return
    }
    this.selectedTicker = ticker
    this.companyLoading = true
    this.companyFailed = false
    this.companyDetail = null
    this.stocks
      .getCompany(ticker)
      .pipe(catchError(() => of(null as CompanyDetailResponse | null)))
      .subscribe((detail) => {
        // A late answer for a company that is no longer picked is dropped.
        if (this.selectedTicker !== ticker) return
        this.companyDetail = detail
        this.companyFailed = !detail
        this.companyLoading = false
        this.cdr.markForCheck()
      })
  }

  // Diverging heat colour: green for positive mean surprise, red for
  // negative, scaled by the strongest absolute value in the set.
  heatColor(value: number | null): string {
    if (value === null) return 'rgba(160, 160, 184, 0.12)'
    const t = Math.max(-1, Math.min(1, value / this.sectorMaxAbs))
    const hue = t >= 0 ? 145 : 5
    const alpha = 0.12 + 0.5 * Math.abs(t)
    return `hsla(${hue}, 55%, 45%, ${alpha.toFixed(3)})`
  }

  private buildMetricCards(latest: LatestResponse): MetricCard[] {
    const m = latest.run.metrics || {}
    const fmt = (v: number | null | undefined, digits = 2, suffix = '') =>
      v === undefined || v === null ? '-' : `${v.toFixed(digits)}${suffix}`
    return [
      {
        label: 'Information coefficient',
        value: fmt(m['ic_mean'], 3),
        hint: `t-stat ${fmt(m['ic_t'], 2)} across ${latest.run.n_events} filing events`,
      },
      {
        label: 'Long-short, per quarter',
        value: fmt(m['ls_mean_qtr'], 2, '%'),
        hint: `Sharpe ${fmt(m['ls_sharpe'], 2)}, net of costs`,
      },
      {
        label: 'Return direction AUC',
        value: fmt(m['ret_auc'], 3),
        hint: '0.50 is a coin flip; single-name returns are close to it',
      },
      {
        label: 'Volatility R-squared',
        value: fmt(m['vol_r2_model'], 3),
        hint: `vs ${fmt(m['vol_r2_persistence'], 3)} for calibrated persistence`,
      },
    ]
  }

  private renderTrackChart(): void {
    const points = this.trackRecord?.points ?? []
    const canvas = this.trackCanvas()
    if (!points.length || !canvas) return
    const ctx = canvas.nativeElement.getContext('2d')
    if (!ctx) return

    const labels = points.map((p) => p.period_label)
    const lsData = points.map((p) => (p.long_short_ret === null ? null : p.long_short_ret * 100))
    const icData = points.map((p) => p.ic)

    this.chart?.destroy()
    this.chart = new Chart(ctx, {
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: 'Long-short (%/qtr)',
            data: lsData,
            backgroundColor: lsData.map((v) =>
              (v ?? 0) >= 0 ? 'rgba(63, 125, 92, 0.75)' : 'rgba(164, 72, 61, 0.75)'
            ),
            yAxisID: 'y',
            order: 2,
          },
          {
            type: 'line',
            label: 'Information coefficient',
            data: icData,
            borderColor: '#f0c040',
            backgroundColor: '#f0c040',
            borderWidth: 2,
            pointRadius: 3,
            tension: 0.2,
            spanGaps: true,
            yAxisID: 'y1',
            order: 1,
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
        },
        scales: {
          x: {
            ticks: { color: '#a0a0b8', maxRotation: 90, minRotation: 90 },
            grid: { color: 'rgba(255,255,255,0.05)' },
          },
          y: {
            position: 'left',
            ticks: { color: '#a0a0b8', callback: (v) => `${v}%` },
            grid: { color: 'rgba(255,255,255,0.05)' },
            title: { display: true, text: 'Long-short (%/qtr)', color: '#a0a0b8' },
          },
          y1: {
            position: 'right',
            ticks: { color: '#f0c040' },
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'IC', color: '#f0c040' },
          },
        },
      },
    })
  }
}
