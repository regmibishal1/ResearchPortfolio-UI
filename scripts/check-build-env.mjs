// Stops a Cloudflare Pages build early when a required variable is unset,
// instead of shipping a site whose API calls go to a '%%...%%' placeholder.
// A node script rather than ${VAR:?} in package.json, which yarn's own
// shell does not understand.
//
// Usage: check-build-env.mjs NAME... [--production NAME...]
// Names after --production are required only for the production build
// (Pages sets CF_PAGES_BRANCH; production builds from main). Preview builds
// leave the live-data widgets unconfigured on purpose.
const args = process.argv.slice(2)
const split = args.indexOf('--production')
const always = split === -1 ? args : args.slice(0, split)
const production = split === -1 ? [] : args.slice(split + 1)
const required = process.env.CF_PAGES_BRANCH === 'main' ? [...always, ...production] : always
const missing = required.filter((name) => !process.env[name])
if (missing.length > 0) {
  console.error(`Set ${missing.join(', ')} before building for Cloudflare Pages.`)
  process.exit(1)
}
