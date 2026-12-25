// Stops a Cloudflare Pages build early when a required variable is unset,
// instead of shipping a site with empty API addresses. The production build
// also stops when the browser would block the API calls: connect-src in
// _headers has to list the origin of each API address.
//
// Usage: check-build-env.mjs NAME... [--production NAME...]
// Names after --production are required only for the production build
// (Pages sets CF_PAGES_BRANCH; production builds from main). Preview builds
// leave the live-data widgets unconfigured on purpose.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const API_ADDRESSES = ['API_URL', 'MODEL_API_URL']

const args = process.argv.slice(2)
const split = args.indexOf('--production')
const always = split === -1 ? args : args.slice(0, split)
const production = split === -1 ? [] : args.slice(split + 1)
const isProduction = process.env.CF_PAGES_BRANCH === 'main'
const required = isProduction ? [...always, ...production] : always
const missing = required.filter((name) => !process.env[name])
if (missing.length > 0) {
  console.error(`Set ${missing.join(', ')} before building for Cloudflare Pages.`)
  process.exit(1)
}

if (isProduction) {
  const headers = readFileSync(resolve(import.meta.dirname, '../src/_headers'), 'utf8')
  const allowed =
    /^\s+Content-Security-Policy:(.*)$/m
      .exec(headers)?.[1]
      .split(';')
      .map((directive) => directive.trim().split(/\s+/))
      .find(([name]) => name === 'connect-src') ?? []
  const problems = []
  for (const name of API_ADDRESSES) {
    const address = process.env[name] ?? ''
    if (!/^https?:\/\//.test(address) || !URL.canParse(address)) {
      problems.push(`${name} is not a full http(s) address.`)
      continue
    }
    const { origin } = new URL(address)
    if (!allowed.includes(origin)) {
      problems.push(`${name} points to ${origin}, which connect-src in src/_headers does not list.`)
    }
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
}
