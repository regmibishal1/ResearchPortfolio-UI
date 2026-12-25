import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Scenarios, TeamRow } from '../../../services/world-cup.service'
import { WcWhatIfComponent } from './wc-what-if.component'

describe('WcWhatIfComponent', () => {
  const scenarios: Scenarios = {
    as_of_date: '2026-07-05',
    matches: [
      {
        round: 'Quarter-final',
        teams: ['Spain', 'France'],
        p_win: [60, 40],
        n_sims: 1000,
        if_wins: {
          Spain: [
            { team: 'Spain', winner_pct: 45 },
            { team: 'Brazil', winner_pct: 20 },
          ],
          France: [
            { team: 'France', winner_pct: 35 },
            { team: 'Brazil', winner_pct: 22 },
          ],
        },
      },
    ],
  }
  const baseline = [
    { team: 'Spain', winner_pct: 30 },
    { team: 'Brazil', winner_pct: 21 },
  ] as TeamRow[]

  let fixture: ComponentFixture<WcWhatIfComponent>
  let cmp: WcWhatIfComponent

  beforeEach(() => {
    fixture = TestBed.createComponent(WcWhatIfComponent)
    cmp = fixture.componentInstance
    fixture.componentRef.setInput('scenarios', scenarios)
    fixture.componentRef.setInput('baseline', baseline)
    fixture.detectChanges()
  })

  it('starts each match on its first team and measures the change against the snapshot odds', () => {
    const [view] = cmp.views()
    expect(view.pick).toBe('Spain')
    expect(view.rows).toEqual([
      { team: 'Spain', winner_pct: 45, delta: 15 },
      { team: 'Brazil', winner_pct: 20, delta: -1 },
    ])
  })

  it('counts a team with no odds in the snapshot as starting from zero', () => {
    cmp.pickSide(0, 'France')
    expect(cmp.views()[0].rows[0]).toEqual({ team: 'France', winner_pct: 35, delta: 35 })
  })

  it('switches the table when the other side is picked', () => {
    const buttons = fixture.nativeElement.querySelectorAll(
      '.toggle-chip'
    ) as NodeListOf<HTMLButtonElement>
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true')

    buttons[1].click()
    fixture.detectChanges()

    expect(cmp.picks().get(0)).toBe('France')
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true')
    expect(fixture.nativeElement.querySelector('caption').textContent).toContain('France')
    expect(fixture.nativeElement.querySelector('tbody .strong').textContent.trim()).toBe('France')
  })

  it('shows nothing without scenarios', () => {
    fixture.componentRef.setInput('scenarios', null)
    fixture.detectChanges()
    expect(cmp.views()).toEqual([])
    expect(fixture.nativeElement.querySelectorAll('.scenario-card').length).toBe(0)
  })
})
