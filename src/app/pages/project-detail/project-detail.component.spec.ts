import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Title } from '@angular/platform-browser'
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http'
import { BehaviorSubject } from 'rxjs'

import { ProjectDetailComponent } from './project-detail.component'
import { PROJECTS } from '../../data/projects'

describe('ProjectDetailComponent', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>
  const params = new BehaviorSubject(convertToParamMap({}))

  function render(id: string): HTMLElement {
    params.next(convertToParamMap({ id }))
    fixture.detectChanges()
    return fixture.nativeElement as HTMLElement
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: params.asObservable() } },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    })
    fixture = TestBed.createComponent(ProjectDetailComponent)
  })

  const headings = (el: HTMLElement) =>
    [...el.querySelectorAll('h2')].map((h) => h.textContent!.trim())

  it('renders a known project', () => {
    const el = render('showupmd')
    expect(el.querySelector('.detail-page')).not.toBeNull()
    expect(el.querySelector('app-page-not-found')).toBeNull()
  })

  it('titles the page with the project and the site', () => {
    render('durpin')
    expect(TestBed.inject(Title).getTitle()).toBe('Durpin | Bishal Regmi')
  })

  it('shows the not-found page for an unknown project instead of redirecting', () => {
    const el = render('no-such-project')
    expect(el.querySelector('.detail-page')).toBeNull()
    expect(el.querySelector('app-page-not-found')).not.toBeNull()
  })

  it('leads with the breadcrumb, title and results, and explains the project after them', () => {
    const el = render('mri-classification')
    const crumbs = [...el.querySelectorAll('.breadcrumb li')].map((li) => li.textContent!.trim())
    expect(crumbs).toEqual(['Projects', 'Classification of MRI Images'])
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Classification of MRI Images')
    expect(headings(el).slice(0, 4)).toEqual([
      'Results',
      'Explore the results',
      'Overview',
      'What I built',
    ])
  })

  it('opens with what the project is, then what came of it when that is recorded', () => {
    const durpin = PROJECTS.find((p) => p.id === 'durpin')!
    const page = render('durpin')
    expect(page.querySelector('.lede')!.textContent).toBe(durpin.shortDescription)
    expect(page.querySelector('.lede + .outcome')!.textContent).toBe(durpin.outcome!)
    const takeout = PROJECTS.find((p) => p.id === 'takeout-organizer')!
    expect(takeout.outcome).toBeUndefined()
    const plain = render('takeout-organizer')
    expect(plain.querySelector('.lede')!.textContent).toBe(takeout.shortDescription)
    expect(plain.querySelector('.outcome')).toBeNull()
  })

  it('puts the lede and the actions before the results and the image', () => {
    const order = [
      ...render('showupmd').querySelectorAll(
        '.lede, .actions, .result-tiles, .screenshot, .overview'
      ),
    ].map((e) => e.classList[0])
    expect(order).toEqual(['lede', 'actions', 'result-tiles', 'screenshot', 'overview'])
  })

  it('shows the whole description as paragraphs under Overview', () => {
    const durpin = PROJECTS.find((p) => p.id === 'durpin')!
    const paragraphs = [...render('durpin').querySelectorAll('.overview p')].map(
      (p) => p.textContent!
    )
    expect(paragraphs.length).toBe(3)
    expect(paragraphs.join('\n\n')).toBe(durpin.description)
  })

  it('puts the balanced accuracy and the caveat next to the headline accuracy', () => {
    const el = render('mri-classification')
    const tiles = [...el.querySelectorAll('.result-tile')].map((t) => t.textContent!)
    expect(tiles.some((t) => t.includes('99.06%') && t.includes('Test accuracy'))).toBeTrue()
    expect(tiles.some((t) => t.includes('97.22%') && t.includes('Balanced accuracy'))).toBeTrue()
    expect(el.querySelector('.results-note')!.textContent).toContain('not a clinical result')
  })

  it('skips the results section when a project has no measured results', () => {
    const el = render('research-portfolio')
    expect(headings(el)).not.toContain('Results')
  })

  it('shows a model card after what was built, only for projects that have one', () => {
    const el = render('mri-classification')
    const all = headings(el)
    expect(all.indexOf('Model card')).toBe(all.indexOf('What I built') + 1)
    const terms = [...el.querySelectorAll('.model-card dt')].map((dt) => dt.textContent!.trim())
    expect(terms).toEqual(['Data', 'Model', 'Metric', 'Result', 'Known limits', 'Last run'])

    expect(headings(render('showupmd'))).not.toContain('Model card')
  })

  it('labels class notebooks once, as coursework, and never as research', () => {
    const chips = (id: string) =>
      [...render(id).querySelectorAll('.meta-row li')].map((li) => li.textContent!.trim())
    expect(chips('first-semester-notebooks')).toEqual([
      'Fall 2021',
      'Graduate coursework, UMD (DATA 602)',
    ])
    expect(chips('climate-snowfall')).toEqual([
      'Research',
      'Fall 2021',
      'Graduate coursework, UMD (DATA 602)',
    ])
  })

  it('keeps notebook figures to the reading column and under a screen tall', () => {
    const figure = (id: string) =>
      render(id).querySelector<HTMLElement>('app-zoomable-image')!.style.maxWidth
    // 1130 x 1101, held by its height.
    expect(figure('first-semester-notebooks')).toBe('493px')
    // 1626 x 637, held by the column.
    expect(figure('climate-snowfall')).toBe('720px')
    // 523 x 264, never wider than the file.
    expect(figure('spacex-launch-analysis')).toBe('523px')
    // Product screenshots keep the page width.
    expect(figure('showupmd')).toBe('')
  })

  it('links to where the app can be installed, next to the live site', () => {
    const links = Array.from(render('durpin').querySelectorAll<HTMLAnchorElement>('.actions a'))
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      'https://durpin.app',
      'https://apps.apple.com/us/app/durpin/id6821778602',
      'https://durpin.app/android',
    ])
    expect(links[1].textContent).toContain('App Store')
  })

  it('describes an app icon as an icon, and screenshots as screenshots', () => {
    const icon = render('durpin').querySelector('app-zoomable-image img')!
    expect(icon.getAttribute('alt')).toBe('The Durpin app icon')
    const shot = render('showupmd').querySelector('app-zoomable-image img')!
    expect(shot.getAttribute('alt')).toBe('ShowUpMD: Maryland Civic Engagement App screenshot')
  })

  it('leaves the picture out when a project has none', () => {
    const page = render('takeout-organizer')
    expect(page.querySelector('h1')!.textContent).toContain('Takeout Organizer')
    expect(page.querySelector('.screenshot')).toBeNull()
  })

  it('says how big the report download is', () => {
    const el = render('mri-classification')
    const report = [...el.querySelectorAll('.actions a')].find((a) =>
      a.textContent!.includes('report')
    )!
    expect(report.textContent!.trim()).toBe('Read the report (PDF, 7.5 MB) (opens in a new tab)')
  })

  it('orders the actions live site, report, then code', () => {
    const el = render('world-cup-prediction')
    const actions = [...el.querySelectorAll('.actions a')].map((a) => a.textContent!.trim())
    expect(actions[0]).toBe('Open the dashboard')
    expect(actions.slice(1).every((a) => a.startsWith('Code'))).toBeTrue()
  })

  it('links the posts written about the project, newest first', () => {
    const el = render('climate-snowfall')
    expect(headings(el)).toContain('Written about this project')
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.post-links a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/blog/will-it-snow-tomorrow',
      '/blog/going-back-to-my-first-data-science-project',
    ])
    const dates = [...el.querySelectorAll('.post-links time')].map((d) => d.textContent)
    expect(dates).toEqual(['Jul 25, 2026', 'Jul 11, 2026'])
  })

  it('leaves the posts section out when nothing was written about the project', () => {
    expect(headings(render('showupmd'))).not.toContain('Written about this project')
  })

  it('ends the case study with how to get in touch, before the pager', () => {
    const el = render('showupmd')
    expect(headings(el).at(-1)).toBe("Let's connect")
    const card = el.querySelector('app-contact-card')!
    expect(card.hasAttribute('data-pagefind-ignore')).toBeTrue()
    expect(
      card.compareDocumentPosition(el.querySelector('.pager')!) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(render('no-such-project').querySelector('app-contact-card')).toBeNull()
  })

  it('links the neighboring projects and follows the id when it changes', () => {
    const second = PROJECTS[1]
    let el = render(second.id)
    const pager = [...el.querySelectorAll<HTMLAnchorElement>('.pager a')]
    expect(pager.map((a) => a.getAttribute('href'))).toEqual([
      `/project/${PROJECTS[0].id}`,
      `/project/${PROJECTS[2].id}`,
    ])

    el = render(PROJECTS[0].id)
    expect(el.querySelector('h1')!.textContent!.trim()).toBe(PROJECTS[0].title)
    expect(el.querySelectorAll('.pager a').length).toBe(1)
  })
})
