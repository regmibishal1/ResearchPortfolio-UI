import { ComponentFixture, TestBed } from '@angular/core/testing'

import { ContactCardComponent } from './contact-card.component'
import { CONTACT, RESUME_PDF } from '../../data/resume'

describe('ContactCardComponent', () => {
  let fixture: ComponentFixture<ContactCardComponent>
  let el: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ContactCardComponent] }).compileComponents()
    fixture = TestBed.createComponent(ContactCardComponent)
    fixture.detectChanges()
    el = fixture.nativeElement
  })

  it('is a named section that a contact link can jump to', () => {
    const section = el.querySelector('section#contact')!
    const title = el.querySelector(`#${section.getAttribute('aria-labelledby')}`)!
    expect(title.tagName).toBe('H2')
    expect(title.textContent!.trim()).toBe("Let's connect")
  })

  it('takes keyboard focus when a contact link jumps to it', () => {
    const section = el.querySelector<HTMLElement>('#contact')!
    section.focus()
    expect(document.activeElement).toBe(section)
  })

  it('shows the address as text and makes Email the one primary button', () => {
    expect(el.querySelector('.contact-address')!.textContent).toBe('contact@bishalregmi.com')
    const primary = [...el.querySelectorAll<HTMLAnchorElement>('.btn-primary')]
    expect(primary.map((a) => a.getAttribute('href'))).toEqual(['mailto:contact@bishalregmi.com'])
  })

  it('offers email, copy, the resume and the profiles, in that order', () => {
    const items = [...el.querySelectorAll('.contact-links li')].map((li) => {
      const link = li.querySelector('a')
      return link ? link.getAttribute('href') : li.querySelector('button')!.textContent!.trim()
    })
    expect(items).toEqual([
      `mailto:${CONTACT.email}`,
      'Copy email',
      `/${RESUME_PDF}`,
      CONTACT.linkedin,
      CONTACT.github,
    ])
    expect(el.querySelector(`a[href="/${RESUME_PDF}"]`)!.hasAttribute('download')).toBeTrue()
  })

  it('says which links open a new tab', () => {
    const newTab = [...el.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')]
    expect(newTab.length).toBe(2)
    for (const a of newTab) expect(a.textContent).toContain('(opens in a new tab)')
  })
})
