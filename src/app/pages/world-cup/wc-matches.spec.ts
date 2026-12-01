import {
  BracketResponse,
  MatchDetail,
  PlayedMatch,
  PlayedMatchesResponse,
} from '../../services/world-cup.service'
import { enrichPlayedMatches, splitRoundGroups, winnerOf } from './wc-matches'

function match(
  date: string,
  home: string,
  away: string,
  score: [number, number],
  group: string | null = null
): PlayedMatch {
  return {
    match_date: date,
    home_team: home,
    away_team: away,
    home_score: score[0],
    away_score: score[1],
    group_name: group,
  }
}

function detail(teams: string[], winner: string, penalties = false): MatchDetail {
  return {
    teams,
    predicted_score: [1, 0],
    played: true,
    actual_score: [1, 1],
    went_to_penalties: penalties,
    winner,
    top_factors: null,
  }
}

function played(matches: PlayedMatch[]): PlayedMatchesResponse {
  return { matches } as PlayedMatchesResponse
}

function bracket(details: Record<string, MatchDetail[]>): BracketResponse {
  return { match_details: details } as BracketResponse
}

describe('World Cup played matches', () => {
  const matches = [
    match('2026-06-12', 'Canada', 'Mexico', [2, 1], 'B'),
    match('2026-06-11', 'Spain', 'Japan', [3, 0], 'A'),
    match('2026-06-16', 'Spain', 'Peru', [1, 1], 'A'),
    match('2026-07-04', 'France', 'Spain', [1, 1]),
    match('2026-06-29', 'Brazil', 'Ghana', [2, 0]),
  ]
  const details = {
    R32: [detail(['Ghana', 'Brazil'], 'Brazil')],
    QF: [detail(['Spain', 'France'], 'Spain', true)],
  }

  it('labels group matches by group and knockout matches by round', () => {
    const enriched = enrichPlayedMatches(played(matches), bracket(details))
    expect(enriched.map((m) => m.round_label)).toEqual([
      'Group B',
      'Group A',
      'Group A',
      'Quarter-final',
      'Round of 32',
    ])
    expect(enriched.map((m) => m.is_knockout)).toEqual([false, false, false, true, true])
  })

  it('finds a knockout match whichever side the bracket lists first', () => {
    const [quarter] = enrichPlayedMatches(
      played([match('2026-07-04', 'France', 'Spain', [1, 1])]),
      bracket(details)
    )
    expect(quarter.went_to_penalties).toBeTrue()
    expect(quarter.penalty_winner).toBe('Spain')
  })

  it('treats a match with no bracket entry as a group match', () => {
    const [m] = enrichPlayedMatches(
      played([match('2026-07-01', 'Italy', 'Chile', [0, 0])]),
      bracket({})
    )
    expect(m.round_label).toBe('Group Stage')
    expect(m.is_knockout).toBeFalse()
  })

  it('lists groups by name and knockout rounds in playing order, each day oldest first', () => {
    const { group, knockout } = splitRoundGroups(
      enrichPlayedMatches(played(matches), bracket(details))
    )
    expect(group.map((g) => [g.round, g.match_count])).toEqual([
      ['Group A', 2],
      ['Group B', 1],
    ])
    expect(group[0].dateGroups.map((d) => d.date)).toEqual(['2026-06-11', '2026-06-16'])
    expect(knockout.map((g) => g.round)).toEqual(['Round of 32', 'Quarter-final'])
  })

  it('names the winner from the score, or from the shootout when there was one', () => {
    const [groupB, , draw, shootout] = enrichPlayedMatches(played(matches), bracket(details))
    expect(winnerOf(groupB)).toBe('home')
    expect(winnerOf(draw)).toBeNull()
    expect(winnerOf(shootout)).toBe('away')
    expect(winnerOf({ ...shootout, penalty_winner: null })).toBeNull()
  })
})
