import { DOCUMENT } from '@angular/common'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Title } from '@angular/platform-browser'

import { AppPrivacyComponent } from './app-privacy.component'

describe('AppPrivacyComponent', () => {
  let fixture: ComponentFixture<AppPrivacyComponent>
  let page: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AppPrivacyComponent] }).compileComponents()

    fixture = TestBed.createComponent(AppPrivacyComponent)
    fixture.detectChanges()
    page = fixture.nativeElement
  })

  it('titles the page after both apps', () => {
    const title = 'Privacy policy for the Lab and Brain Dump apps'
    expect(page.querySelector('h1')?.textContent?.trim()).toBe(title)
    expect(TestBed.inject(Title).getTitle()).toContain(title)
  })

  it('stays readable by crawlers and points at its own address', () => {
    const head = TestBed.inject(DOCUMENT).head
    expect(head.querySelector('meta[name="robots"]')).toBeNull()
    expect(head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://bishalregmi.com/apps/privacy'
    )
  })

  it('covers each section of the policy and gives a contact address', () => {
    const headings = Array.from(page.querySelectorAll('h2')).map((h) => h.textContent?.trim())
    expect(headings).toEqual([
      'What the apps collect and share',
      'Lab',
      'Brain Dump',
      'Security',
      'Deleting your data',
      'Children',
      'Contact',
    ])
    expect(page.querySelector('a[href="mailto:contact@bishalregmi.com"]')).not.toBeNull()
  })
})
