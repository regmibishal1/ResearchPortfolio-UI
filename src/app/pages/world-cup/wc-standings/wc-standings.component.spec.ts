import { ComponentFixture, TestBed } from '@angular/core/testing'
import { TeamRow } from '../../../services/world-cup.service'
import { WcStandingsComponent } from './wc-standings.component'

function team(name: string, winner: number, elo: number): TeamRow {
  return {
    team: name,
    winner_pct: winner,
    final_pct: winner * 2,
    sf_pct: winner * 3,
    qf_pct: winner * 3.5,
    r16_pct: winner * 4,
    r32_pct: 100,
    elo,
  }
}

describe('WcStandingsComponent', () => {
  const rows: TeamRow[] = [
    team('Brazil', 25, 2100),
    team('Argentina', 5, 2200),
    team('Canada', 20, 1900),
  ]

  let fixture: ComponentFixture<WcStandingsComponent>
  let cmp: WcStandingsComponent

  function create(inputs: Record<string, unknown> = {}): void {
    fixture = TestBed.createComponent(WcStandingsComponent)
    cmp = fixture.componentInstance
    fixture.componentRef.setInput('rows', rows)
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
    fixture.detectChanges()
  }

  const order = () => cmp.sorted().map((r) => r.team)
  const shownTeams = () =>
    Array.from(
      fixture.nativeElement.querySelectorAll('tbody .team-col') as NodeListOf<Element>
    ).map((cell) => cell.textContent?.trim())
  const headers = () =>
    Array.from(
      fixture.nativeElement.querySelectorAll('thead .sort-btn') as NodeListOf<Element>
    ).map((button) => button.textContent?.trim())

  it('defaults to championship probability, highest first', () => {
    create()
    expect(order()).toEqual(['Brazil', 'Canada', 'Argentina'])
    expect(shownTeams()).toEqual(['Brazil', 'Canada', 'Argentina'])
  })

  it('sorts the team column alphabetically and reverses on second click', () => {
    create()

    cmp.sortBy('team')
    expect(cmp.sort().asc).toBeTrue()
    expect(order()).toEqual(['Argentina', 'Brazil', 'Canada'])

    cmp.sortBy('team')
    expect(cmp.sort().asc).toBeFalse()
    expect(order()).toEqual(['Canada', 'Brazil', 'Argentina'])
  })

  it('sorts a numeric column descending by default', () => {
    create()

    cmp.sortBy('elo')
    expect(order()).toEqual(['Argentina', 'Brazil', 'Canada'])
    expect(cmp.sortIcon('elo')).toBe('arrow_downward')
    expect(cmp.ariaSort('elo')).toBe('descending')
    expect(cmp.sortIcon('winner_pct')).toBe('unfold_more')
    expect(cmp.ariaSort('winner_pct')).toBe('none')
  })

  it('sorts by the change since the previous snapshot when that column is active', () => {
    create({
      latest: false,
      deltas: new Map([
        ['Brazil', -3],
        ['Argentina', 5],
        ['Canada', 0],
      ]),
    })

    cmp.sortBy('delta')
    expect(order()).toEqual(['Argentina', 'Canada', 'Brazil'])

    cmp.sortBy('delta')
    expect(order()).toEqual(['Brazil', 'Canada', 'Argentina'])
  })

  it('sorts when a column header is clicked and marks that column', () => {
    create()
    const elo = Array.from(
      fixture.nativeElement.querySelectorAll('thead .sort-btn') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.trim() === 'Elo')!

    elo.click()
    fixture.detectChanges()

    expect(shownTeams()).toEqual(['Argentina', 'Brazil', 'Canada'])
    expect(elo.closest('th')?.getAttribute('aria-sort')).toBe('descending')
  })

  it('shows the change column for earlier snapshots only', () => {
    create()
    expect(headers()).not.toContain('Change')

    create({ latest: false, asOf: '2026-07-05', lockedCount: 91 })
    expect(headers()).toContain('Change')
    expect(fixture.nativeElement.textContent).toContain('91 matches locked in')
  })

  it('previews the top eight teams until all are asked for', () => {
    create({ rows: Array.from({ length: 48 }, (_, i) => team(`T${i}`, 48 - i, 1500)) })
    expect(cmp.visible().length).toBe(8)
    expect(shownTeams().length).toBe(8)

    const showAll = fixture.nativeElement.querySelector('.show-all-btn') as HTMLButtonElement
    expect(showAll.textContent).toContain('Show all 48 teams')
    showAll.click()
    fixture.detectChanges()

    expect(cmp.showAll()).toBeTrue()
    expect(shownTeams().length).toBe(48)
    expect(showAll.getAttribute('aria-expanded')).toBe('true')
  })

  it('shows how far each team got, not odds, once the tournament is over', () => {
    const none = { winner_pct: 0, final_pct: 0, sf_pct: 0, qf_pct: 0, r16_pct: 0, r32_pct: 0 }
    const finished: TeamRow[] = [
      { ...none, team: 'Haiti', elo: 1500 },
      { ...none, team: 'Austria', r32_pct: 100, elo: 1800 },
      { ...none, team: 'Argentina', final_pct: 100, sf_pct: 100, r32_pct: 100, elo: 2249 },
      { ...none, team: 'Spain', winner_pct: 100, final_pct: 100, r32_pct: 100, elo: 2256 },
    ]
    create({ rows: finished, complete: true })
    const cells = (n: number) =>
      Array.from(
        fixture.nativeElement.querySelectorAll(`tbody td:nth-child(${n})`) as NodeListOf<Element>
      ).map((td) => td.textContent?.trim())

    expect(headers()).toEqual(['Team', 'Reached', 'Elo'])
    expect(shownTeams()).toEqual(['Spain', 'Argentina', 'Austria', 'Haiti'])
    expect(cells(3)).toEqual(['Champion', 'Final', 'Round of 32', 'Group stage'])
    expect(fixture.nativeElement.querySelector('.bar')).toBeNull()
    expect(fixture.nativeElement.textContent).not.toContain('%')
    expect(cmp.ariaSort('reached')).toBe('descending')

    cmp.sortBy('reached')
    fixture.detectChanges()
    expect(shownTeams()).toEqual(['Haiti', 'Austria', 'Argentina', 'Spain'])
  })

  it('goes back to championship odds when the sorted column is not in the table', () => {
    create({ sort: { key: 'reached', asc: true } })
    expect(order()).toEqual(['Brazil', 'Canada', 'Argentina'])
    expect(cmp.ariaSort('winner_pct')).toBe('descending')
  })

  it('titles the table for a finished tournament', () => {
    create({ complete: true })
    expect(fixture.nativeElement.querySelector('#standings-title').textContent.trim()).toBe(
      'Final standings'
    )
  })
})
