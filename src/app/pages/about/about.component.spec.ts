import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { AboutComponent } from './about.component'
import { EDUCATION, EXPERIENCE } from '../../data/resume'
import { SKILL_CATEGORIES } from '../../data/skills'

describe('AboutComponent', () => {
  let fixture: ComponentFixture<AboutComponent>
  let el: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [provideRouter([])],
    }).compileComponents()
    fixture = TestBed.createComponent(AboutComponent)
    fixture.detectChanges()
    el = fixture.nativeElement
  })

  it('puts experience and education before skills, and ends with contact', () => {
    const sections = [...el.querySelectorAll('h2')].map((h) => h.textContent!.trim())
    expect(sections).toEqual([
      'Bishal Regmi',
      'Experience',
      'Education',
      'Papers and reports',
      'Skills and technologies',
      'Certifications',
      "Let's connect",
    ])
  })

  it('leads with one h1, the photo, the role and the bio', () => {
    const header = el.querySelector('.about-header')!
    expect([...el.querySelectorAll('h1')].map((h) => h.textContent!.trim())).toEqual(['About'])
    expect(header.querySelector('img')!.alt).toBe('Bishal Regmi')
    expect(header.querySelector('.profile-role')!.textContent).toContain('Data Scientist')
    expect(header.querySelector('.profile-bio')!.textContent).toContain('T. Rowe Price')
    expect(header.querySelectorAll('.stats .stat').length).toBe(4)
  })

  it('shows the AWS certification under Certifications, not again with the skills', () => {
    expect(el.querySelector('#certifications')!.textContent).toContain('AWS Certified')
    expect(el.querySelector('#skills')!.textContent).not.toContain('Certified')
  })

  it('gives the stats as label and value pairs', () => {
    const first = el.querySelector('.stats .stat')!
    expect(first.querySelector('dt')!.textContent!.trim()).toBe('Experience')
    expect(first.querySelector('dd')!.textContent).toContain('years')
  })

  it('gives each job and degree one line, and leaves the detail to the resume page', () => {
    const lines = (id: string) =>
      [...el.querySelectorAll(`#${id} .record`)].map((row) => [
        row.querySelector('h3')!.textContent!.trim(),
        row.querySelector('.record-date')!.textContent!.trim(),
      ])
    expect(lines('experience')).toEqual(
      EXPERIENCE.map((job) => [`${job.title}, ${job.subtitle}`, job.date])
    )
    expect(lines('education')).toEqual(
      EDUCATION.map((school) => [`${school.title}, ${school.subtitle}`, school.date])
    )
    expect(el.querySelector('#experience')!.textContent).not.toContain(EXPERIENCE[0].points[0].text)

    const link = el.querySelector<HTMLAnchorElement>('#experience a')!
    expect(link.textContent!.trim()).toBe('See the full r\u00e9sum\u00e9')
    expect(link.getAttribute('href')).toBe('/resume')
  })

  it('lists every skill in one row per category, with the first four standing out', () => {
    const rows = [...el.querySelectorAll('#skills .spec-row')]
    expect(rows.map((row) => row.querySelector('dt')!.textContent!.trim())).toEqual(
      SKILL_CATEGORIES.map((category) => category.name)
    )
    rows.forEach((row, i) => {
      const { skills } = SKILL_CATEGORIES[i]
      expect(row.querySelector('dd')!.textContent!.trim()).toBe(skills.join(', '))
      expect(row.querySelector('.skill-rest')!.textContent).toBe(`, ${skills.slice(4).join(', ')}`)
    })
  })

  it('links the skills to the skill picker on the resume page', () => {
    const link = el.querySelector('.skills-link')!
    expect(link.getAttribute('href')).toBe('/resume#filter-title')
  })

  it('opens profile links in a new tab but not the email link', () => {
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.contact-links a')]
    const email = links.find((a) => a.href.startsWith('mailto:'))!
    expect(email.hasAttribute('target')).toBeFalse()
    expect(links.filter((a) => a.target === '_blank').length).toBe(2)
  })

  it('lists each report with its size and a link to its case study', () => {
    const papers = [...el.querySelectorAll('.paper')]
    expect(papers.length).toBeGreaterThan(0)
    for (const paper of papers) {
      expect(paper.querySelector('.paper-title a')!.getAttribute('href')).toMatch(/\.pdf$/)
      expect(paper.querySelector('.paper-meta')!.textContent).toMatch(/PDF, [\d.]+ (KB|MB)/)
      expect(paper.querySelector('.paper-case')!.getAttribute('href')).toMatch(/^\/project\//)
    }
  })
})
