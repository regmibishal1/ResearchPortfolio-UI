import {
  BracketResponse,
  PlayedMatch,
  PlayedMatchesResponse,
} from '../../services/world-cup.service'

const KO_ROUND_LABELS: Record<string, string> = {
  R32: 'Round of 32',
  R16: 'Round of 16',
  QF: 'Quarter-final',
  SF: 'Semi-final',
  Bronze: 'Third place',
  Final: 'Final',
}

const KO_ORDER = [
  'Round of 32',
  'Round of 16',
  'Quarter-final',
  'Semi-final',
  'Third place',
  'Final',
]

/** A played match with the round it belongs to and how a knockout tie was settled. */
export interface EnrichedMatch extends PlayedMatch {
  round_label: string
  is_knockout: boolean
  went_to_penalties: boolean
  penalty_winner: string | null
}

export interface DateGroup {
  date: string
  matches: EnrichedMatch[]
}

export interface RoundGroup {
  round: string
  is_knockout: boolean
  match_count: number
  dateGroups: DateGroup[]
}

function buildKnockoutLookup(
  bracket: BracketResponse
): Map<string, { round: string; went_to_penalties: boolean; winner: string | null }> {
  const lookup = new Map<
    string,
    { round: string; went_to_penalties: boolean; winner: string | null }
  >()
  for (const [key, label] of Object.entries(KO_ROUND_LABELS)) {
    for (const d of bracket.match_details?.[key] ?? []) {
      const pairKey = [...d.teams].sort().join('|')
      lookup.set(pairKey, {
        round: label,
        went_to_penalties: d.went_to_penalties,
        winner: d.winner,
      })
    }
  }
  return lookup
}

/** Labels each played match with its round, using the bracket for the knockouts. */
export function enrichPlayedMatches(
  played: PlayedMatchesResponse,
  bracket: BracketResponse
): EnrichedMatch[] {
  const koLookup = buildKnockoutLookup(bracket)
  const koStart = '2026-06-28'
  return played.matches.map((m) => {
    if (m.match_date >= koStart) {
      const key = [m.home_team, m.away_team].sort().join('|')
      const ko = koLookup.get(key)
      if (ko) {
        return {
          ...m,
          round_label: ko.round,
          is_knockout: true,
          went_to_penalties: ko.went_to_penalties,
          penalty_winner: ko.winner,
        }
      }
    }
    return {
      ...m,
      round_label: m.group_name ? `Group ${m.group_name}` : 'Group Stage',
      is_knockout: false,
      went_to_penalties: false,
      penalty_winner: null,
    }
  })
}

function groupByDate(matches: EnrichedMatch[]): DateGroup[] {
  const byDate = new Map<string, EnrichedMatch[]>()
  for (const m of matches) {
    const list = byDate.get(m.match_date) ?? []
    list.push(m)
    byDate.set(m.match_date, list)
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, matches]) => ({ date, matches }))
}

/** Groups matches by round: the groups in name order, the knockouts in playing order. */
export function splitRoundGroups(enriched: EnrichedMatch[]): {
  group: RoundGroup[]
  knockout: RoundGroup[]
} {
  const byRound = new Map<string, EnrichedMatch[]>()
  for (const m of enriched) {
    const list = byRound.get(m.round_label) ?? []
    list.push(m)
    byRound.set(m.round_label, list)
  }

  const toGroup = (round: string, matches: EnrichedMatch[]): RoundGroup => ({
    round,
    is_knockout: KO_ORDER.includes(round),
    match_count: matches.length,
    dateGroups: groupByDate(matches),
  })

  const groupRounds = [...byRound.entries()]
    .filter(([r]) => !KO_ORDER.includes(r))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([r, m]) => toGroup(r, m))

  const knockoutRounds = KO_ORDER.filter((r) => byRound.has(r)).map((r) =>
    toGroup(r, byRound.get(r)!)
  )

  return { group: groupRounds, knockout: knockoutRounds }
}

/** Which side won a played match, counting a penalty shootout. */
export function winnerOf(m: EnrichedMatch): 'home' | 'away' | null {
  if (m.went_to_penalties) {
    if (m.penalty_winner === m.home_team) return 'home'
    if (m.penalty_winner === m.away_team) return 'away'
    return null
  }
  if (m.home_score === m.away_score) return null
  return m.home_score > m.away_score ? 'home' : 'away'
}
