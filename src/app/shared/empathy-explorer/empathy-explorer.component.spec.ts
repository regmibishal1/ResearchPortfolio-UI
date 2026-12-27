import { ComponentFixture, TestBed } from '@angular/core/testing'

import { EmpathyExplorerComponent } from './empathy-explorer.component'

describe('EmpathyExplorerComponent', () => {
  let fixture: ComponentFixture<EmpathyExplorerComponent>
  let el: HTMLElement

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [EmpathyExplorerComponent] })
    fixture = TestBed.createComponent(EmpathyExplorerComponent)
    fixture.detectChanges()
    el = fixture.nativeElement
  })

  const rounds = () => Array.from(el.querySelectorAll('.round'))
  /** For each table of a round: its target and the method tagged as best. */
  const winners = (round: Element) =>
    Array.from(round.querySelectorAll('.table-wrap')).map((wrap) => [
      wrap.querySelector('.table-title')!.textContent!.trim(),
      wrap.querySelector('.best-tag')!.closest('td')!.childNodes[0].textContent!.trim(),
    ])

  it("shows the report's final round before the early one", () => {
    expect(rounds().map((r) => r.querySelector('.round-title')!.textContent!.trim())).toEqual([
      'Final round: longer training, article id only',
      'First round: every extra feature, five epochs at most',
    ])
  })

  it('marks the best correlation per target, which is the text alone for intensity', () => {
    expect(winners(rounds()[0])).toEqual([
      ['Empathy', 'Article id as a number'],
      ['Emotional Polarity', 'Article id as a category'],
      ['Emotional Intensity', 'Text-only baseline'],
    ])
    for (const wrap of Array.from(el.querySelectorAll('.table-wrap'))) {
      expect(wrap.querySelectorAll('.best-tag').length).toBe(1)
    }
  })

  it('names each scrolling table by its round and target', () => {
    const labels = Array.from(el.querySelectorAll('.table-scroll')).map((t) =>
      t.getAttribute('aria-label')
    )
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels[0]).toBe(
      'Final round: longer training, article id only, Empathy, scrolls sideways'
    )
  })
})
