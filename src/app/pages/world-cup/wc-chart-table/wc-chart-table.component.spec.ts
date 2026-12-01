import { ComponentFixture, TestBed } from '@angular/core/testing'
import { WcChartTableComponent } from './wc-chart-table.component'

describe('WcChartTableComponent', () => {
  let fixture: ComponentFixture<WcChartTableComponent>

  beforeEach(() => {
    fixture = TestBed.createComponent(WcChartTableComponent)
    fixture.detectChanges()
  })

  it('renders nothing until it has a table', () => {
    expect(fixture.nativeElement.querySelector('details')).toBeNull()
  })

  it('lays the data out with one row per label and a dash for a missing value', () => {
    fixture.componentRef.setInput('label', 'Date')
    fixture.componentRef.setInput('table', {
      caption: 'Championship probability (%) by snapshot date',
      columns: ['Spain', 'France'],
      rows: [
        { label: '2026-06-11', values: [14, null] },
        { label: '2026-06-12', values: [18.46, 10] },
      ],
    })
    fixture.detectChanges()

    const el = fixture.nativeElement as HTMLElement
    const cells = (selector: string) =>
      Array.from(el.querySelectorAll(selector)).map((n) => n.textContent?.trim())
    expect(el.querySelector('caption')?.textContent?.trim()).toBe(
      'Championship probability (%) by snapshot date'
    )
    expect(cells('thead th')).toEqual(['Date', 'Spain', 'France'])
    expect(cells('tbody th')).toEqual(['2026-06-11', '2026-06-12'])
    expect(cells('tbody td')).toEqual(['14', '-', '18.5', '10'])
  })

  it('reports being opened and closed, and opens when told to', () => {
    fixture.componentRef.setInput('table', { caption: 'Odds', columns: ['Spain'], rows: [] })
    fixture.detectChanges()
    const details = fixture.nativeElement.querySelector('details') as HTMLDetailsElement
    expect(details.open).toBeFalse()

    details.open = true
    details.dispatchEvent(new Event('toggle'))
    fixture.detectChanges()
    expect(fixture.componentInstance.open()).toBeTrue()

    fixture.componentRef.setInput('open', false)
    fixture.detectChanges()
    expect(details.open).toBeFalse()
  })
})
