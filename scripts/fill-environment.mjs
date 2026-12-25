// Fills the '%%NAME%%' placeholders in environment.prod.ts from the
// environment variables of the same name; an unset one becomes an empty
// string. Each value goes in as a quoted string literal, so characters such
// as & \ | or ' arrive unchanged. Never print a value here: the API key is
// one of them. Run by `yarn build:cf` after check-build-env.mjs.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const file = resolve(import.meta.dirname, '../src/environments/environment.prod.ts')
const names = []
const filled = readFileSync(file, 'utf8').replace(/'%%([A-Z0-9_]+)%%'/g, (_, name) => {
  names.push(name)
  return JSON.stringify(process.env[name] ?? '')
})
if (names.length === 0) {
  console.error(
    'environment.prod.ts has no placeholders left. Restore it with: git checkout -- src/environments/environment.prod.ts'
  )
  process.exit(1)
}
writeFileSync(file, filled)
console.log(`Filled ${names.join(', ')} in environment.prod.ts.`)
