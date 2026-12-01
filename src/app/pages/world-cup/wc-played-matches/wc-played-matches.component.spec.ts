import { ComponentFixture, TestBed } from '@angular/core/testing'
import { EnrichedMatch } from '../wc-matches'
import { WcPlayedMatchesComponent } from './wc-played-matches.component'

function match(
  date: string,
  home: string,
  away: string,
  score: [number, number],
  round: string,
  penaltyWinner: string | null = null
): EnrichedMatch {
  return {
    match_date: date,
    home_team: home,
    away_team: away,
    home_score: score[0],
    away_score: score[1],
    group_name: null,
    round_label: round,
    is_knockout: !round.startsWith('Group'),
    went_to_penalties: penaltyWinner !== null,
    penalty_winner: penaltyWinner,
  }
}

describe('WcPlayedMatchesComponent', () => {
  const matches = [
    match('2026-06-11', 'Spain', 'Japan', [3, 0], 'Group A'),
    match('2026-07-04', 'France', 'Spain', [1, 1], 'Quarter-final', 'Spain'),
  ]

  let fixture: ComponentFixture<WcPlayedMatchesComponent>

  const el = () => fixture.nativeElement as HTMLElement

  function create(list: EnrichedMatch[], lockedCount: number): void {
    fixture = TestBed.createComponent(WcPlayedMatchesComponent)
    fixture.componentRef.setInput('matches', list)
    fixture.componentRef.setInput('lockedCount', lockedCount)
    fixture.detectChanges()
  }

  it('shows nothing before any match is played', () => {
    create([], 0)
    expect(el().textContent?.trim()).toBe('')
  })

  it('counts the locked matches and keeps the list closed until asked', () => {
    create(matches, 2)
    expect(el().querySelector('.context-strip span')?.textContent).toContain('2 matches locked')
    expect(el().querySelector('#played-matches')).toBeNull()

    const toggle = el().querySelector('.disclosure') as HTMLButtonElement
    expect(toggle.textContent).toContain('Show all 2 matches')
    toggle.click()
    fixture.detectChanges()

    expect(fixture.componentInstance.open()).toBeTrue()
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.textContent).toContain('Hide matches')
    expect(el().querySelector('#played-matches')).not.toBeNull()
  })

  it('says "match" for a single one', () => {
    create([matches[0]], 1)
    expect(el().querySelector('.context-strip span')?.textContent?.trim()).toBe('1 match locked in')
  })

  it('lists the group stage before the knockouts and marks each winner', () => {
    create(matches, 2)
    fixture.componentRef.setInput('open', true)
    fixture.detectChanges()

    const headings = Array.from(el().querySelectorAll('.played-heading')).map((h) =>
      h.textContent?.trim()
    )
    expect(headings).toEqual(['Group stage', 'Knockout rounds'])

    const winners = Array.from(el().querySelectorAll('.score-winner')).map((w) =>
      w.textContent?.trim()
    )
    expect(winners).toEqual(['Spain', 'Spain'])
    expect(el().querySelector('.score-note')?.textContent).toContain('Spain won on penalties')
  })
})
