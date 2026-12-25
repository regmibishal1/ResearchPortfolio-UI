import { TestBed, fakeAsync, tick } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { of, throwError } from 'rxjs'
import { delay } from 'rxjs/operators'
import { Chart } from 'chart.js'
import { PROJECTS } from '../../data/projects'

import { StocksComponent } from './stocks.component'
import {
  CompaniesResponse,
  LatestResponse,
  RunMeta,
  StocksService,
  TrackRecordResponse,
} from '../../services/stocks.service'

const run: RunMeta = {
  id: 1,
  as_of_date: '2026-07-05',
  label: null,
  universe_size: 154,
  n_events: 7421,
  start_date: '2009-04-15',
  end_date: '2026-07-01',
  run_timestamp_utc: '2026-07-05T12:00:00Z',
  metrics: { ic_mean: 0.038, ic_t: 2.74, ls_mean_qtr: 0.89, ls_sharpe: 0.5 },
}

const latest: LatestResponse = {
  run,
  sectors: [
    {
      sector: 'XLK',
      sector_name: 'Information Technology',
      n_names: 16,
      mean_sue: 0.5,
      mean_predicted_vol: 0.2,
      mean_exret_63: 0.01,
    },
  ],
}

const companies: CompaniesResponse = { run, companies: [] }

const track: TrackRecordResponse = {
  run,
  points: [
    { period_label: '2024', ic: 0.04, long_short_ret: 0.008, n: 4 },
    { period_label: '2025', ic: 0.02, long_short_ret: 0.007, n: 4 },
  ],
}

// Reassigned per test (and reset in beforeEach) so specs stay independent
// regardless of execution order.
let trackResponse: TrackRecordResponse

// delay(0) delivers each response on a macrotask, like real HTTP. The
// component must therefore draw the chart when the canvas appears in the
// DOM, not when the subscribe callback runs; drawing any earlier is the
// blank-panel regression this spec pins down.
const stocksStub: Partial<StocksService> = {
  getLatest: () => of(latest).pipe(delay(0)),
  getCompanies: () => of(companies).pipe(delay(0)),
  getTrackRecord: () => of(trackResponse).pipe(delay(0)),
}

describe('StocksComponent', () => {
  beforeEach(async () => {
    trackResponse = track
    await TestBed.configureTestingModule({
      imports: [StocksComponent],
      providers: [provideRouter([]), { provide: StocksService, useValue: stocksStub }],
    }).compileComponents()
  })

  it('renders the track-record chart once async data lands', fakeAsync(() => {
    const fixture = TestBed.createComponent(StocksComponent)
    fixture.detectChanges() // ngOnInit subscribes; view still shows loading
    tick() // responses arrive on their macrotasks
    fixture.detectChanges() // loading gate flips; canvas enters the DOM

    const canvas: HTMLCanvasElement | null =
      fixture.nativeElement.querySelector('.chart-wrap canvas')
    expect(canvas).withContext('track-record canvas should render').toBeTruthy()
    expect(Chart.getChart(canvas as HTMLCanvasElement))
      .withContext('a Chart instance should be attached to the canvas')
      .toBeTruthy()

    fixture.destroy() // release the Chart instance between specs
  }))

  it('hides the track-record panel when no points exist', fakeAsync(() => {
    trackResponse = { run, points: [] }

    const fixture = TestBed.createComponent(StocksComponent)
    fixture.detectChanges()
    tick()
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.chart-wrap'))
      .withContext('empty track record should collapse the panel entirely')
      .toBeNull()

    fixture.destroy()
  }))

  it('says which parts failed instead of showing them as empty', fakeAsync(() => {
    const failed = () => throwError(() => new Error('500'))
    const stocks = TestBed.inject(StocksService)
    const parts = [
      spyOn(stocks, 'getCompanies').and.callFake(failed),
      spyOn(stocks, 'getTrackRecord').and.callFake(failed),
    ]
    stocks.getCompany = failed
    const fixture = TestBed.createComponent(StocksComponent)
    const el: HTMLElement = fixture.nativeElement
    fixture.detectChanges()
    tick()
    fixture.detectChanges()
    expect(parts.every((part) => part.calls.any())).toBeTrue()
    expect(el.textContent).toContain('The company signals could not be loaded')
    expect(el.textContent).toContain('The track record could not be loaded')
    expect(el.textContent).not.toContain('No company signals in this snapshot')

    fixture.componentInstance.selectCompany('AAPL')
    fixture.changeDetectorRef.markForCheck()
    fixture.detectChanges()
    expect(el.querySelector('.detail [role="alert"]')!.textContent).toContain('AAPL')
    fixture.destroy()
  }))

  it('links back to a page that exists', () => {
    const fixture = TestBed.createComponent(StocksComponent)
    fixture.detectChanges()
    const href = fixture.nativeElement.querySelector('.back-link').getAttribute('href')
    expect(['/project', ...PROJECTS.map((p) => '/project/' + p.id)]).toContain(href)
    fixture.destroy()
  })

  it('shows a dash for a metric the evaluation could not compute', () => {
    const component = TestBed.createComponent(StocksComponent).componentInstance
    const cards = component['buildMetricCards']({
      ...latest,
      run: { ...run, metrics: { ...run.metrics, ic_mean: null } },
    })
    expect(cards[0].value).toBe('-')
    expect(cards[1].value).toBe('0.89%')
  })

  it('sorts the company table by the chosen column and toggles direction', () => {
    const fixture = TestBed.createComponent(StocksComponent)
    const cmp = fixture.componentInstance
    cmp.companies = [
      { ticker: 'BBB', sector: 'XLK', sue: 0.5, predicted_vol: null } as never,
      { ticker: 'AAA', sector: 'XLF', sue: 1.5, predicted_vol: 0.3 } as never,
      { ticker: 'CCC', sector: 'XLE', sue: null, predicted_vol: 0.2 } as never,
    ]

    // Default: SUE descending, with the null SUE sinking to the bottom.
    expect(cmp.visibleCompanies.map((c) => c.ticker)).toEqual(['AAA', 'BBB', 'CCC'])

    // Sort by ticker: text columns default to ascending.
    cmp.sortBy('ticker')
    expect(cmp.sortAsc).toBeTrue()
    expect(cmp.visibleCompanies.map((c) => c.ticker)).toEqual(['AAA', 'BBB', 'CCC'])

    // Clicking the active column reverses it.
    cmp.sortBy('ticker')
    expect(cmp.sortAsc).toBeFalse()
    expect(cmp.visibleCompanies.map((c) => c.ticker)).toEqual(['CCC', 'BBB', 'AAA'])

    // Numeric columns lead with the top value (descending); the null sinks.
    cmp.sortBy('predicted_vol')
    expect(cmp.sortAsc).toBeFalse()
    expect(cmp.visibleCompanies.map((c) => c.ticker)).toEqual(['AAA', 'CCC', 'BBB'])
    expect(cmp.sortIcon('predicted_vol')).toBe('arrow_downward')
    expect(cmp.sortIcon('sue')).toBe('unfold_more')

    // Reversing to ascending keeps the null at the bottom, not the top.
    cmp.sortBy('predicted_vol')
    expect(cmp.visibleCompanies.map((c) => c.ticker)).toEqual(['CCC', 'AAA', 'BBB'])
    expect(cmp.sortIcon('predicted_vol')).toBe('arrow_upward')
  })
})
