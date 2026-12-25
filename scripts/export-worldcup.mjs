// Freezes the finished 2026 World Cup data into static files the site serves
// itself, so the dashboard no longer depends on the API being up.
//
// Usage (needs the API base URL and its API key; nothing secret is written):
//   WORLDCUP_API_URL=http://<api-host> FASTAPI_API_KEY=<key> node scripts/export-worldcup.mjs
//
// Writes to src/assets/data/world-cup/:
//   latest.json             what the page loads on open (latest run, bracket,
//                           played matches, report card, scenarios, wrap-up)
//   history.json            odds history for every stage, keyed by stage
//   snapshots/<date>.json   bracket, report card, scenarios and wrap-up as of
//                           each daily snapshot, loaded when that date is picked
// A report card, scenarios or wrap-up the API does not have (404) is stored as
// null; anything else missing stops the export. Files are only written once
// everything has arrived, so a failed run leaves the last export as it was.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = process.env.WORLDCUP_API_URL
const key = process.env.FASTAPI_API_KEY
if (!base || !key) {
  console.error('Set WORLDCUP_API_URL and FASTAPI_API_KEY.')
  process.exit(1)
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'src/assets/data/world-cup')
const TOURNAMENT = '2026'
const OPTIONAL = new Set(['report-card', 'scenarios', 'retrospective'])
const STAGES = ['winner', 'final', 'sf', 'qf', 'r16', 'r32']

async function get(path, params = {}) {
  const url = new URL(`${base.replace(/\/$/, '')}/worldcup/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url, { headers: { 'X-API-Key': key } })
  if (res.status === 404 && OPTIONAL.has(path)) return null
  if (!res.ok) throw new Error(`${res.status} for ${url.pathname}${url.search}`)
  return res.json()
}

const files = new Map()

const t = { tournament: TOURNAMENT }
const latest = await get('latest', { limit: '48' })
files.set('latest.json', {
  latest,
  bracket: await get('bracket', t),
  played: await get('played-matches', t),
  reportCard: await get('report-card', t),
  scenarios: await get('scenarios', t),
  retrospective: await get('retrospective', t),
})

// Without a team list the history route returns only the top 10, which
// leaves every other team at 0% on earlier snapshots.
const teams = latest.leaderboard.map((row) => row.team)
const history = {}
for (const stage of STAGES) {
  history[stage] = await get('history', { stage, teams: teams.join(',') })
  const found = history[stage].series.length
  if (found !== teams.length) {
    throw new Error(`history for ${stage} has ${found} teams, expected ${teams.length}`)
  }
}
files.set('history.json', history)

const dates = [
  ...new Set(history.winner.series.flatMap((s) => s.points.map((p) => p.as_of_date))),
].sort()
for (const date of dates) {
  const d = { ...t, as_of_date: date }
  files.set(`snapshots/${date}.json`, {
    bracket: await get('bracket', d),
    reportCard: await get('report-card', d),
    scenarios: await get('scenarios', d),
    retrospective: await get('retrospective', d),
  })
}

for (const [rel, data] of files) {
  const file = join(out, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(data) + '\n')
}

console.log(`export-worldcup: latest, ${STAGES.length} stage histories, ${dates.length} snapshots`)
