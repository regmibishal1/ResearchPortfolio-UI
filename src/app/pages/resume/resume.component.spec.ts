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

  function openTab(label: string): HTMLButtonElement {
    const tab = [...el.querySelectorAll<HTMLButtonElement>('.skill-tab')].find(
      (b) => b.textContent!.trim() === label
    )!
    tab.click()
    fixture.detectChanges()
    return tab
  }

  function findChip(skill: string): HTMLButtonElement {
    return [...el.querySelectorAll<HTMLButtonElement>('.filter-chips button')].find(
      (b) => b.textContent!.trim() === skill
    )!
  }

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

  it('lets a link to the skill picker move keyboard focus there', () => {
    const title = el.querySelector<HTMLElement>('#filter-title')!
    title.focus()
    expect(document.activeElement).toBe(title)
  })

  it('offers each skill once, and only when some work used it', () => {
    const offered = component.skillTabs.flatMap((tab) => tab.skills)
    expect(offered.length).toBeGreaterThan(0)
    expect(new Set(offered).size).toBe(offered.length)
    for (const skill of offered) {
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
    openTab('Frameworks')
    const chip = findChip('gRPC')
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

  it('shows one category of skills at a time', () => {
    expect(findChip('C#')).toBeDefined()
    expect(findChip('Docker')).toBeUndefined()
    const tab = openTab('Cloud')
    expect(tab.getAttribute('aria-selected')).toBe('true')
    expect(el.querySelectorAll('.skill-tab[aria-selected="true"]').length).toBe(1)
    expect(findChip('Docker')).toBeDefined()
    expect(findChip('C#')).toBeUndefined()
  })

  it('keeps the picked skill when another tab opens, marks its tab, and clears it', () => {
    findChip('Python').click()
    openTab('Cloud')
    expect(component.selected).toBe('Python')
    expect(el.querySelector('.skill-tab:has(.picked-dot)')!.textContent).toContain('Languages')

    el.querySelector<HTMLButtonElement>('.filter-clear')!.click()
    fixture.detectChanges()
    expect(component.selected).toBeNull()
    expect(el.querySelector('.picked-dot, .filter-clear, .match')).toBeNull()
  })

  it('jumps to the first match on request, and only when the page has one', () => {
    const button = () =>
      [...el.querySelectorAll<HTMLButtonElement>('.filter-result button')].find((b) =>
        b.textContent!.includes('Show first match')
      )
    expect(button()).toBeUndefined()

    findChip('Python').click()
    fixture.detectChanges()
    const first = el.querySelector<HTMLElement>('.match')!
    const scroll = spyOn(first, 'scrollIntoView')
    expect(scroll).not.toHaveBeenCalled()
    button()!.click()
    expect(scroll).toHaveBeenCalled()
    expect(document.activeElement).toBe(first)
    // The status is read out on every change; the button is not part of it.
    expect(button()!.closest('[aria-live]')).toBeNull()

    component.selected = 'a skill nobody used'
    expect(component.hasMatch).toBeFalse()
  })

  it('moves between tabs with the arrow keys', () => {
    const first = el.querySelector<HTMLButtonElement>('.skill-tab')!
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    fixture.detectChanges()
    expect(component.activeTab).toBe(component.skillTabs.at(-1)!)
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))
    expect(component.activeTab).toBe(component.skillTabs[0])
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
    openTab('Data Science')
    const chip = findChip('PyTorch')
    expect(el.querySelector('.filter-also')).toBeNull()
    chip.click()
    fixture.detectChanges()
    const links = [...el.querySelectorAll('.filter-also a')].map((a) => a.getAttribute('href'))
    expect(links).toContain('/project/mri-classification')
  })

  it('folds a long list of other projects', () => {
    findChip('Python').click()
    fixture.detectChanges()
    expect(component.alsoUsedIn.length).toBeGreaterThan(3)
    const list = el.querySelector<HTMLDetailsElement>('details.filter-also')!
    expect(list.open).toBeFalse()
    expect(list.querySelectorAll('a').length).toBe(component.alsoUsedIn.length)
  })
})
