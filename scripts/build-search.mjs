// Builds the Pagefind search index into the built site. Runs after
// finalize-static, so it reads the final <route>.html files and gives each
// page its canonical extensionless URL itself instead of letting Pagefind
// derive one from the file name. Only the page's <main> is indexed, so the
// nav and footer do not match every query. The paper PDFs are added as
// records of their own so a search can find a report directly.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import * as pagefind from 'pagefind'
import { loadData, root } from './lib/load-data.mjs'

const browser = resolve(root, 'dist/research-portfolio-ui/browser')

// List pages repeat text from the pages they link to, so only the pages
// that hold the content itself are indexed. The app privacy policy is not
// portfolio content, so it stays out of the search too.
const SKIP = new Set(['/', '/project', '/blog', '/world-cup', '/apps/privacy'])
const routes = readFileSync(resolve(root, 'prerender-routes.txt'), 'utf8')
  .split('\n')
  .map((r) => r.trim())
  .filter((r) => r && !SKIP.has(r))

const { PAPERS } = await loadData('src/app/data/projects.ts')

const { index, errors } = await pagefind.createIndex({
  rootSelector: 'main',
  forceLanguage: 'en',
})
if (!index) throw new Error(`pagefind: ${errors.join(', ')}`)

for (const route of routes) {
  const content = readFileSync(join(browser, `${route}.html`), 'utf8')
  const added = await index.addHTMLFile({ url: route, content })
  if (added.errors.length) throw new Error(`pagefind ${route}: ${added.errors.join(', ')}`)
}

for (const project of PAPERS) {
  const added = await index.addCustomRecord({
    url: `/${project.paper.url}`,
    content: `${project.paper.title}. ${project.coursework ?? ''}. ${project.shortDescription}`,
    language: 'en',
    meta: { title: `${project.paper.title} (PDF)` },
  })
  if (added.errors.length) throw new Error(`pagefind paper: ${added.errors.join(', ')}`)
}

// Text of a piece of built HTML, without tags, entities or extra spaces.
const text = (html) =>
  html
    .replace(/<\/h\d>/g, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

function find(route, pattern) {
  const match = readFileSync(join(browser, `${route}.html`), 'utf8').match(pattern)
  if (!match) throw new Error(`pagefind: ${pattern} not found in ${route}.html`)
  return text(match[1])
}

// Two places people search for by name that the pages above do not cover:
// the World Cup dashboard, whose full text would crowd out its write-up, and
// the contact section of the About page. Their words come from the built
// pages, plus the names of the dashboard's tabs.
const dashboardTitle = find('/world-cup', /<title>([^|<]+)/)
const dashboardIntro = find('/world-cup', /<meta name="description" content="([^"]+)"/)
const contactText = find('/about', /<section[^>]* id="contact"[^>]*>([\s\S]*?)<\/section>/)
const PLACES = [
  {
    url: '/world-cup',
    title: dashboardTitle,
    content: `${dashboardTitle}. ${dashboardIntro} Dashboard: Wrap-up, Bracket, Odds over time, Model grades.`,
  },
  { url: '/about#contact', title: 'Contact', content: `Contact. ${contactText}` },
]

for (const { url, title, content } of PLACES) {
  const added = await index.addCustomRecord({ url, content, language: 'en', meta: { title } })
  if (added.errors.length) throw new Error(`pagefind ${url}: ${added.errors.join(', ')}`)
}

const written = await index.writeFiles({ outputPath: join(browser, 'pagefind') })
if (written.errors.length) throw new Error(`pagefind: ${written.errors.join(', ')}`)
await pagefind.close()
console.log(
  `build-search: ${routes.length} pages, ${PAPERS.length} papers and ${PLACES.length} named places indexed`
)
