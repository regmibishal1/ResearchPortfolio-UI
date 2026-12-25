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

  it('breaks ties at the end by the average over all snapshots', async () => {
    // Every team but one ends level: at 0 for the title, at 100 for the round of 32.
    const others = (end: number, start: number) =>
      Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map((t, i) => [t, [start + i, end]]))
    fixture.componentRef.setInput('histories', {
      winner: history('winner', { ...others(0, 1), France: [36, 0], Spain: [12, 100] }),
      r32: history('r32', { ...others(100, 40), France: [99, 100], Spain: [98, 100] }),
    })
    const teams = () => cmp.view()?.datasets.map((d) => d.label)
    fixture.detectChanges()
    expect(teams()).toEqual(['Spain', 'France', 'E', 'D', 'C', 'B'])

    fixture.componentRef.setInput('stage', 'r32')
    fixture.detectChanges()
    await fixture.whenStable()
    expect(teams()).toEqual(['France', 'Spain', 'E', 'D', 'C', 'B'])
    expect(cmp.view()?.summary).toContain('France, Spain, E, D, C and B end level at 100.0%.')
  })

  it('names each line in a legend outside the canvas, by color and dash', () => {
    const items = Array.from(
      fixture.nativeElement.querySelectorAll('.legend li') as NodeListOf<HTMLElement>
    )
    expect(items.map((li) => li.textContent?.trim())).toEqual(['Spain', 'France'])
    const strokes = items.map((li) => li.querySelector('line')!)
    expect(strokes[0].getAttribute('stroke')).not.toBe(strokes[1].getAttribute('stroke'))
    expect(strokes[1].getAttribute('stroke-dasharray')).toBe('8 4')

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
