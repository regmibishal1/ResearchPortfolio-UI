import { DOCUMENT } from '@angular/core'
import { TestBed } from '@angular/core/testing'

import { POSTS } from '../data/blog'
import { PROJECTS } from '../data/projects'
import { SeoService, pageTitle } from './seo.service'

describe('SeoService', () => {
  let seo: SeoService
  let doc: Document

  const jsonLd = () => {
    const script = doc.getElementById('page-jsonld')
    return script ? JSON.parse(script.textContent ?? '') : null
  }
  const canonical = () =>
    doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null

  beforeEach(() => {
    TestBed.configureTestingModule({})
    seo = TestBed.inject(SeoService)
    doc = TestBed.inject(DOCUMENT)
  })

  afterEach(() => seo.setNoIndex('reset'))

  it('sets the canonical link and og:url from the page path', () => {
    seo.setPage({ title: 'About | Bishal Regmi', description: 'About me', path: '/about' })

    expect(canonical()).toBe('https://bishalregmi.com/about')
    expect(doc.head.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(
      'https://bishalregmi.com/about'
    )
  })

  it('uses the page preview card, or the site-wide card when a page has none', () => {
    const image = () =>
      doc.head.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? null

    seo.setPage({ title: 'A', description: 'a', path: '/a', image: '/assets/og/a.jpg' })
    expect(image()).toBe('https://bishalregmi.com/assets/og/a.jpg')
    expect(doc.head.querySelector('meta[name="twitter:image"]')?.getAttribute('content')).toBe(
      'https://bishalregmi.com/assets/og/a.jpg'
    )

    seo.setPage({ title: 'B', description: 'b', path: '/b' })
    expect(image()).toBe('https://bishalregmi.com/assets/og/home.jpg')
  })

  it('keeps the short text for search results and the longer one for link previews', () => {
    const meta = (selector: string) => doc.head.querySelector(selector)?.getAttribute('content')
    seo.setPage({ title: 'C', description: 'Short', socialDescription: 'Longer text', path: '/c' })
    expect(meta('meta[name="description"]')).toBe('Short')
    expect(meta('meta[property="og:description"]')).toBe('Longer text')
    expect(meta('meta[name="twitter:description"]')).toBe('Longer text')

    seo.setPage({ title: 'D', description: 'Only one', path: '/d' })
    expect(meta('meta[property="og:description"]')).toBe('Only one')
  })

  it('emits page schema and a breadcrumb trail starting at Home as one graph', () => {
    seo.setPage({
      title: 'Post',
      description: 'A post',
      path: '/blog/a-post',
      schema: [{ '@type': 'BlogPosting', headline: 'Post' }],
      breadcrumbs: [
        { name: 'Blog', path: '/blog' },
        { name: 'Post', path: '/blog/a-post' },
      ],
    })

    const data = jsonLd()
    expect(data['@context']).toBe('https://schema.org')
    expect(data['@graph'][0]['@type']).toBe('BlogPosting')
    const crumbs = data['@graph'][1].itemListElement
    expect(crumbs.map((c: { name: string }) => c.name)).toEqual(['Home', 'Blog', 'Post'])
    expect(crumbs[0].item).toBe('https://bishalregmi.com/')
    expect(crumbs[2].position).toBe(3)
  })

  it('drops structured data and the canonical link on noindex pages', () => {
    seo.setPage({
      title: 'About',
      description: 'About me',
      path: '/about',
      breadcrumbs: [{ name: 'About', path: '/about' }],
    })
    seo.setNoIndex('404: Page Not Found | Bishal Regmi')

    expect(jsonLd()).toBeNull()
    expect(canonical()).toBeNull()
    expect(doc.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex')
  })
})

describe('pageTitle', () => {
  it('adds the name to a title that fits a search result', () => {
    expect(pageTitle('Durpin')).toBe('Durpin | Bishal Regmi')
  })

  it('leaves a long title on its own', () => {
    const long = 'Will it snow tomorrow? Rebuilding my first model honestly'
    expect(pageTitle(long)).toBe(long)
  })

  it('keeps every post and project title within what a search result shows', () => {
    for (const { title } of [...POSTS, ...PROJECTS]) {
      expect(pageTitle(title).length).withContext(title).toBeLessThanOrEqual(65)
    }
  })
})
