// Checks every prerendered page in the build output:
//   - page weight: at most 150 KB raw and 25 KB gzipped, so a heavy
//     component cannot creep back onto a page unnoticed;
//   - meta description: present and at most 160 characters, since search
//     results cut longer ones off;
//   - module preload links: root-relative, since Pages sends them as Early
//     Hints headers that resolve against the page, not <base href>.
// And every HTML file in the output, prerendered or not, against the
// Content-Security-Policy in _headers:
//   - each inline script the browser would run, and each inline event
//     handler, has its sha256 in script-src (handlers also need
//     'unsafe-hashes'), so a build tool upgrade that changes one fails here
//     instead of breaking the live page;
//   - script-src lists no hash that nothing uses;
//   - no javascript: links.
// Run after `yarn build`.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { root } from './lib/load-data.mjs'

const MAX_RAW = 150 * 1024
const MAX_GZIP = 25 * 1024
const MAX_DESCRIPTION = 160

const browser = resolve(root, 'dist/research-portfolio-ui/browser')
const routes = readFileSync(resolve(root, 'prerender-routes.txt'), 'utf8')
  .split('\n')
  .map((r) => r.trim())
  .filter(Boolean)

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const problems = []
let heaviest = { route: '', raw: 0, gzip: 0 }
for (const route of routes) {
  const file = join(browser, route === '/' ? 'index.html' : `${route}.html`)
  const html = readFileSync(file)
  const raw = html.length
  const gzip = gzipSync(html).length
  if (raw > heaviest.raw) heaviest = { route, raw, gzip }
  if (raw > MAX_RAW) problems.push(`${route}: ${(raw / 1024).toFixed(1)} KB raw (limit 150 KB)`)
  if (gzip > MAX_GZIP)
    problems.push(`${route}: ${(gzip / 1024).toFixed(1)} KB gzipped (limit 25 KB)`)

  const match = html.toString().match(/<meta name="description" content="([^"]*)"/)
  const description = match ? decode(match[1]) : ''
  if (!description) problems.push(`${route}: no meta description`)
  else if (description.length > MAX_DESCRIPTION) {
    problems.push(`${route}: description is ${description.length} characters (limit 160)`)
  }
  if (/<link rel="modulepreload" href="(?!\/|https?:)/.test(html.toString())) {
    problems.push(`${route}: module preload link is not root-relative`)
  }
}

// Script types the browser executes; anything else (JSON-LD, the transfer
// state) is a data block that the policy does not apply to.
const EXECUTABLE = new Set(['', 'module', 'text/javascript', 'application/javascript'])
const sha256 = (text) => `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`

const policies = readFileSync(join(browser, '_headers'), 'utf8')
  .split('\n')
  .map((line) => /^\s+Content-Security-Policy(-Report-Only)?:\s*(.+)$/.exec(line))
  .filter(Boolean)
if (policies.length !== 1) {
  problems.push(`_headers: expected one Content-Security-Policy line, found ${policies.length}`)
}
const scriptSrc =
  (policies[0]?.[2] ?? '')
    .split(';')
    .map((d) => d.trim().split(/\s+/))
    .find((d) => d[0] === 'script-src')
    ?.slice(1) ?? []
const allowed = new Set(
  scriptSrc.filter((v) => v.startsWith("'sha256-")).map((v) => v.slice(1, -1))
)
const used = new Set()
// hash -> what it is and the files that carry it, for one line per hash.
const missing = new Map()
let inlineScripts = 0
let handlers = 0

const htmlFiles = readdirSync(browser, { recursive: true })
  .filter((name) => name.endsWith('.html'))
  .map((name) => join(browser, name))
for (const file of htmlFiles) {
  const name = relative(browser, file).replace(/\\/g, '/')
  const html = readFileSync(file, 'utf8')
  const need = (hash, what) => {
    used.add(hash)
    if (allowed.has(hash)) return
    if (!missing.has(hash)) missing.set(hash, { what, files: [] })
    missing.get(hash).files.push(name)
  }
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\ssrc\s*=/i.test(attrs)) continue
    const type = (/\stype\s*=\s*["']?([^"'\s>]*)/i.exec(attrs)?.[1] ?? '').toLowerCase()
    if (!EXECUTABLE.has(type)) continue
    inlineScripts++
    need(sha256(body), 'inline script')
  }
  // Handlers and links are looked for in tags only, with script and style
  // bodies taken out first so their text cannot look like an attribute.
  const tags =
    html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').match(/<[a-z][^<>]*>/gi) ?? []
  for (const tag of tags) {
    for (const [, attr, , double, single] of tag.matchAll(
      /\s(on[a-z]+)\s*=\s*("([^"]*)"|'([^']*)')/gi
    )) {
      handlers++
      need(sha256(decode(double ?? single)), `inline ${attr} handler`)
    }
    if (/\s(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i.test(tag)) {
      problems.push(`${name}: javascript: link`)
    }
  }
}
for (const [hash, { what, files }] of missing) {
  const where = files.length === 1 ? files[0] : `${files[0]} and ${files.length - 1} more`
  problems.push(`${where}: ${what} is not in script-src: '${hash}'`)
}
if (handlers && !scriptSrc.includes("'unsafe-hashes'")) {
  problems.push("_headers: inline event handlers need 'unsafe-hashes' in script-src")
}
for (const hash of allowed) {
  if (!used.has(hash)) problems.push(`_headers: script-src lists a hash no page uses: '${hash}'`)
}

if (problems.length) {
  console.error(`check-pages: ${problems.length} problems\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(
  `check-pages: ${routes.length} pages within limits; heaviest ${heaviest.route} at ` +
    `${(heaviest.raw / 1024).toFixed(1)} KB raw, ${(heaviest.gzip / 1024).toFixed(1)} KB gzipped`
)
console.log(
  `check-pages: ${htmlFiles.length} HTML files, ${inlineScripts} inline scripts and ${handlers} inline ` +
    `handlers covered by ${allowed.size} script-src ${allowed.size === 1 ? 'hash' : 'hashes'}`
)
