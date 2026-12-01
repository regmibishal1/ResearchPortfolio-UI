import { ComponentFixture, TestBed } from '@angular/core/testing'
import { HistoryResponse, HistoryStage } from '../../../services/world-cup.service'
import { Chart } from '../wc-chart'
import { WcOddsComponent } from './wc-odds.component'

function history(stage: string, teams: Record<string, number[]>): HistoryResponse {
  const dates = ['2026-06-11', '2026-06-12']
  return {
    tournament_key: 'wc2026',
    stage,
    series: Object.entries(teams).map(([team, values]) => ({
      team,
      points: values.map((value, i) => ({
        as_of_date: dates[i],
        label: null,
        n_played_matches_locked: 2 * (i + 1),
        value,
      })),
    })),
  }
}

describe('WcOddsComponent', () => {
  const histories: Partial<Record<HistoryStage, HistoryResponse>> = {
    winner: history('winner', { France: [12, 10], Spain: [14, 18.5] }),
    final: history('final', { France: [25, 31], Spain: [28, 30] }),
  }

  let fixture: ComponentFixture<WcOddsComponent>
  let cmp: WcOddsComponent

  const canvas = () => fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement

  beforeEach(async () => {
    fixture = TestBed.createComponent(WcOddsComponent)
    cmp = fixture.componentInstance
    fixture.componentRef.setInput('histories', histories)
    fixture.detectChanges()
    await fixture.whenStable()
  })

  it('charts the teams ahead at the end first', () => {
    expect(cmp.view()?.datasets.map((d) => d.label)).toEqual(['Spain', 'France'])
    expect(Chart.getChart(canvas())?.data.datasets.length).toBe(2)
  })

  it('describes the chart in words and as a table', () => {
    const view = cmp.view()!
    expect(view.summary).toBe(
      'Line chart of Championship probability for 2 teams across 2 snapshots, ' +
        '2026-06-11 to 2026-06-12. Spain ends highest at 18.5%.'
    )
    expect(canvas().getAttribute('aria-label')).toBe(view.summary)
    expect(view.table.columns).toEqual(['Spain', 'France'])
    expect(view.table.rows).toEqual([
      { label: '2026-06-11', values: [14, 12] },
      { label: '2026-06-12', values: [18.5, 10] },
    ])
  })

  it('redraws for the stage that is picked', async () => {
    const select = fixture.nativeElement.querySelector('#stage-select') as HTMLSelectElement
    select.value = 'final'
    select.dispatchEvent(new Event('change'))
    fixture.detectChanges()
    await fixture.whenStable()

    expect(cmp.stage()).toBe('final')
    expect(cmp.view()?.datasets.map((d) => d.label)).toEqual(['France', 'Spain'])
    expect(Chart.getChart(canvas())?.data.datasets[0].label).toBe('France')
    expect(fixture.nativeElement.querySelector('.panel-intro').textContent).toContain(
      'Final probability over time'
    )
  })

  it('draws nothing for a stage with no history', async () => {
    fixture.componentRef.setInput('stage', 'qf')
    fixture.detectChanges()
    await fixture.whenStable()
    expect(cmp.view()).toBeNull()
    expect(fixture.nativeElement.querySelector('details')).toBeNull()
  })
})
