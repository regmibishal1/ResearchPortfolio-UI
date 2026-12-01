import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ReportCard } from '../../../services/world-cup.service'
import { Chart } from '../wc-chart'
import { WcGradesComponent } from './wc-grades.component'

describe('WcGradesComponent', () => {
  const card: ReportCard = {
    as_of_date: '2026-07-19',
    n_matches: 104,
    model: { n: 104, accuracy: 0.6635, brier: 0.1912, log_loss: 0.5631 },
    baseline: { n: 104, accuracy: 0.625, brier: 0.2004, log_loss: 0.5822 },
    by_stage: {
      group: { n: 72, accuracy: 0.6667, brier: 0.19, log_loss: 0.56 },
      knockout: { n: 32, accuracy: 0.6563, brier: 0.194, log_loss: 0.57 },
    },
    calibration: [
      { lo: 0.4, hi: 0.5, n: 20, predicted: 0.45, observed: 0.5 },
      { lo: 0.5, hi: 0.6, n: 30, predicted: 0.55, observed: 0.6 },
    ],
    matches: [
      {
        date: '2026-06-11',
        home: 'Spain',
        away: 'Japan',
        score: [3, 0],
        stage: 'group',
        probs: [0.62, 0.22, 0.16],
        predicted: 'home',
        actual: 'home',
        correct: true,
      },
    ],
  }

  let fixture: ComponentFixture<WcGradesComponent>
  let cmp: WcGradesComponent

  const el = () => fixture.nativeElement as HTMLElement

  async function create(reportCard: ReportCard | null): Promise<void> {
    fixture = TestBed.createComponent(WcGradesComponent)
    cmp = fixture.componentInstance
    fixture.componentRef.setInput('reportCard', reportCard)
    fixture.detectChanges()
    await fixture.whenStable()
  }

  it('says so when a snapshot has no graded matches', async () => {
    await create(null)
    expect(el().querySelector('.state-block')?.textContent).toContain('No graded matches yet')
    expect(el().querySelector('canvas')).toBeNull()

    await create({ ...card, n_matches: 0 })
    expect(el().querySelector('.state-block')).not.toBeNull()
  })

  it('shows accuracy from the count of correct calls', async () => {
    await create(card)
    const tiles = Array.from(el().querySelectorAll('.tile')).map((t) => t.textContent ?? '')
    expect(tiles[0]).toContain('104')
    expect(tiles[1]).toContain('66.3%')
    expect(tiles[1]).toContain('Elo baseline 62.5%')
  })

  it('draws the calibration chart and offers it as a table', async () => {
    await create(card)
    const chart = Chart.getChart(el().querySelector('canvas') as HTMLCanvasElement)
    expect(chart?.data.labels).toEqual(['40-50%', '50-60%'])
    expect(chart?.data.datasets[0].data).toEqual([50, 60])
    expect(cmp.view()?.table.rows).toEqual([
      { label: '40-50%', values: [45, 50, 20] },
      { label: '50-60%', values: [55.00000000000001, 60, 30] },
    ])
  })

  it('lists every graded match once asked', async () => {
    await create(card)
    expect(el().querySelector('#receipts')).toBeNull()

    const toggle = el().querySelector('.heading-row .disclosure') as HTMLButtonElement
    expect(toggle.textContent).toContain('Show all 1 matches')
    toggle.click()
    fixture.detectChanges()

    expect(cmp.showReceipts()).toBeTrue()
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const row = el().querySelector('#receipts tbody tr')?.textContent ?? ''
    expect(row).toContain('Spain vs Japan')
    expect(row).toContain('Yes')
  })

  it('clears the chart when the next snapshot has no calibration data', async () => {
    await create(card)
    const canvas = el().querySelector('canvas') as HTMLCanvasElement
    expect(Chart.getChart(canvas)).toBeDefined()

    fixture.componentRef.setInput('reportCard', { ...card, calibration: [] })
    fixture.detectChanges()
    await fixture.whenStable()

    expect(cmp.view()).toBeNull()
    expect(Chart.getChart(canvas)).toBeUndefined()
  })
})
