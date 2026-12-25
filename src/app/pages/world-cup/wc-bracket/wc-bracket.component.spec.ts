import { ComponentFixture, TestBed } from '@angular/core/testing'
import { BracketResponse, MatchDetail, TopFactor } from '../../../services/world-cup.service'
import { WcBracketComponent } from './wc-bracket.component'

function detail(teams: string[], extra: Partial<MatchDetail> = {}): MatchDetail {
  return {
    teams,
    predicted_score: [1, 1],
    predicted_winner: null,
    played: false,
    actual_score: null,
    went_to_penalties: false,
    winner: null,
    top_factors: null,
    ...extra,
  }
}

function factor(feature: string, label: string, value: number, favors: string | null): TopFactor {
  return { feature, label, value, impact: 0.1, favors }
}

// Spain and Brazil meet in the final of a snapshot taken before it was played.
function bracket(final: Partial<MatchDetail> = {}): BracketResponse {
  const sf = [
    ['South Africa', 'Spain'],
    ['Brazil', 'United States'],
  ]
  return {
    run_id: 1,
    as_of_date: '2026-06-11',
    tournament_key: '2026',
    group_winners: {},
    best_thirds: [],
    r32: [],
    r16: [],
    qf: [],
    sf,
    final_pair: ['Spain', 'Brazil'],
    champion: 'Brazil',
    match_details: {
      SF: sf.map((teams) => detail(teams)),
      Final: [detail(['Spain', 'Brazil'], final)],
    },
  }
}

describe('WcBracketComponent', () => {
  let fixture: ComponentFixture<WcBracketComponent>

  const clean = (node: Element | null | undefined) =>
    (node?.textContent ?? '').replace(/\s+/g, ' ').trim()
  // A row's pieces are flex items with no space between them in the markup.
  const row = (node: Element | null) => Array.from(node?.children ?? [], clean).join(' ')
  const wide = () => fixture.nativeElement.querySelector('.bracket-wide') as HTMLElement
  const narrow = () => fixture.nativeElement.querySelector('.bracket-narrow') as HTMLElement

  function create(b: BracketResponse, topOdds: { team: string; pct: number } | null = null): void {
    fixture = TestBed.createComponent(WcBracketComponent)
    fixture.componentRef.setInput('bracket', b)
    fixture.componentRef.setInput('topOdds', topOdds)
    fixture.detectChanges()
  }

  it('explains a predicted champion that is not the team with the highest title odds', () => {
    create(bracket(), { team: 'Spain', pct: 14.7767 })
    expect(clean(narrow().querySelector('.champion-label'))).toBe('Champion on this path')
    expect(clean(narrow().querySelector('.path-note'))).toContain(
      'Highest title odds in this snapshot: Spain (14.8%).'
    )
  })

  it('leaves the explanation out when the two agree or the final is played', () => {
    create(bracket(), { team: 'Brazil', pct: 17.2 })
    expect(narrow().querySelector('.path-note')).toBeNull()

    create(bracket({ played: true, actual_score: [0, 1], winner: 'Brazil' }), {
      team: 'Spain',
      pct: 100,
    })
    expect(narrow().querySelector('.path-note')).toBeNull()
    expect(clean(narrow().querySelector('.champion-label'))).toBe('Champion')
  })

  it('says who goes through when the predicted score is level', () => {
    create(bracket())
    expect(row(narrow().querySelector('.match-note'))).toBe('Predicted 1-1 Brazil to win')
    const semis = Array.from(wide().querySelectorAll('.match-note')).map(row)
    expect(semis).toContain('Predicted 1-1 Spain to go through')

    create(bracket({ predicted_winner: 'Brazil' }))
    expect(row(narrow().querySelector('.match-note'))).toBe('Predicted 1-1 Brazil on penalties')
  })

  it('shortens long names in the wide bracket and keeps the full name for screen readers', () => {
    create(bracket())
    const team = Array.from(wide().querySelectorAll('.team')).find((t) =>
      t.textContent?.includes('South Africa')
    )!
    expect(clean(team.querySelector('.team-name'))).toBe('S. Africa')
    expect(team.querySelector('.team-name')?.getAttribute('aria-hidden')).toBe('true')
    expect(clean(team.querySelector('.visually-hidden'))).toBe('South Africa')

    fixture.componentRef.setInput('round', 'sf')
    fixture.detectChanges()
    expect(Array.from(narrow().querySelectorAll('.team-name')).map(clean)).toContain('South Africa')
  })

  it('names the team ahead on each input and favors no one for a neutral site', () => {
    create(
      bracket({
        top_factors: [
          factor('is_neutral', 'Neutral venue', 1, 'Brazil'),
          factor('elo_diff', 'Rating gap', -6.72, 'Brazil'),
          factor('form_diff', 'Recent form', 0.1, 'Spain'),
        ],
      })
    )
    ;(narrow().querySelector('.why-btn') as HTMLButtonElement).click()
    fixture.detectChanges()

    expect(clean(narrow().querySelector('.factors-note'))).toContain('largest first')
    expect(Array.from(narrow().querySelectorAll('.factor')).map(row)).toEqual([
      'No home advantage',
      'Rating gap Brazil +6.7 Elo favors Brazil',
      'Recent form Spain +10% favors Spain',
    ])
  })

  it('keeps the home side on a match that is not at a neutral site', () => {
    create(bracket({ top_factors: [factor('is_neutral', 'Neutral venue', 0, 'Spain')] }))
    ;(narrow().querySelector('.why-btn') as HTMLButtonElement).click()
    fixture.detectChanges()
    expect(row(narrow().querySelector('.factor'))).toBe('Home advantage favors Spain')
  })
})
