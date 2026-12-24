import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { ResumeComponent } from './resume.component'
import { EXPERIENCE, RESUME_PDF } from '../../data/resume'
import { PROJECTS } from '../../data/projects'
import { SKILL_CATEGORIES } from '../../data/skills'

describe('ResumeComponent', () => {
  let fixture: ComponentFixture<ResumeComponent>
  let component: ResumeComponent
  let el: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResumeComponent],
      providers: [provideRouter([])],
    }).compileComponents()
    fixture = TestBed.createComponent(ResumeComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
    el = fixture.nativeElement
  })

  it('links the generated PDF as a download', () => {
    const pdf = el.querySelector<HTMLAnchorElement>('.resume-actions a[download]')!
    expect(pdf.getAttribute('href')).toBe(`/${RESUME_PDF}`)
  })

  it('lists exactly the public contact details', () => {
    const items = [...el.querySelectorAll('.contact-line li')].map((li) => li.textContent!.trim())
    expect(items).toEqual([
      'Ellicott City, MD',
      'contact@bishalregmi.com',
      'LinkedIn (opens in a new tab)',
      'GitHub (opens in a new tab)',
    ])
  })

  it('lists the projects marked for the resume, with their resume line', () => {
    const titles = [...el.querySelectorAll('.entry.project .entry-title')].map((t) =>
      t.textContent!.trim()
    )
    expect(titles).toContain('Durpin')
    expect(titles).not.toContain('Empathy and Emotion Prediction')
    const durpin = [...el.querySelectorAll('.entry.project')].find((e) =>
      e.textContent!.includes('Durpin')
    )!
    expect(durpin.querySelector('.entry-text')!.textContent).toContain('App Store')
  })

  it('offers each skill once, and only when some work used it', () => {
    expect(component.filterSkills.length).toBeGreaterThan(0)
    expect(new Set(component.filterSkills).size).toBe(component.filterSkills.length)
    for (const skill of component.filterSkills) {
      component.selected = skill
      const found =
        component.experience.some((job) => job.points.some((p) => component.pointMatches(p))) ||
        component.projects.some((p) => component.projectMatches(p)) ||
        component.alsoUsedIn.length > 0
      expect(found).withContext(skill).toBeTrue()
    }
  })

  it('links work only to skills on the skills list', () => {
    const known = SKILL_CATEGORIES.flatMap((c) => c.skills)
    const used = [
      ...EXPERIENCE.flatMap((job) => job.points.flatMap((p) => p.skills)),
      ...PROJECTS.flatMap((p) => p.skills ?? []),
    ]
    expect(used.filter((skill) => !known.includes(skill))).toEqual([])
  })

  it('marks the matching work while a skill is picked and clears on a second press', () => {
    const chip = [...el.querySelectorAll<HTMLButtonElement>('.filter-chips button')].find(
      (b) => b.textContent!.trim() === 'gRPC'
    )!
    chip.click()
    fixture.detectChanges()

    expect(chip.getAttribute('aria-pressed')).toBe('true')
    expect(el.querySelector('.resume-body')!.classList).toContain('filtering')
    const matches = el.querySelectorAll('.entry-points li.match')
    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].textContent).toContain('gRPC')

    chip.click()
    fixture.detectChanges()
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    expect(el.querySelectorAll('.match').length).toBe(0)
  })

  it('finds work that used a skill without naming it', () => {
    component.selected = 'Python'
    const showupmd = component.projects.find((p) => p.id === 'showupmd')!
    expect(showupmd.tags).not.toContain('Python')
    expect(component.projectMatches(showupmd)).toBeTrue()

    const forecasting = component.experience
      .flatMap((job) => job.points)
      .find((p) => p.text.includes('Prophet'))!
    expect(forecasting.text).not.toContain('Python')
    expect(component.pointMatches(forecasting)).toBeTrue()
  })

  it('reads whole words in project tags', () => {
    const project = { ...component.projects[0], skills: [], tags: ['JavaScript'] }
    component.selected = 'Java'
    expect(component.projectMatches(project)).toBeFalse()
    expect(component.projectMatches({ ...project, tags: ['Java Spring Boot'] })).toBeTrue()
  })

  it('links other projects that used the picked skill', () => {
    const chip = [...el.querySelectorAll<HTMLButtonElement>('.filter-chips button')].find(
      (b) => b.textContent!.trim() === 'PyTorch'
    )!
    expect(el.querySelector('.filter-also')).toBeNull()
    chip.click()
    fixture.detectChanges()
    const links = [...el.querySelectorAll('.filter-also a')].map((a) => a.getAttribute('href'))
    expect(links).toContain('/project/mri-classification')
  })
})
