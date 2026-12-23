import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

const root = resolve(import.meta.dirname, '..')
const rootLicense = readFileSync(join(root, 'LICENSE'))

const knownExpressions = new Set([
  '0BSD',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'ISC',
  'MIT',
  'MPL-2.0',
  'PSF-2.0',
  '(MIT OR CC0-1.0)',
])

const errors = []

function checkProject(directory) {
  const manifestPath = join(directory, 'package.json')

  if (!existsSync(manifestPath)) {
    return
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const licensePath = join(directory, 'LICENSE')

  if (manifest.license !== 'MIT') {
    errors.push(manifest.name + ': expected MIT license metadata')
  }

  if (existsSync(licensePath)) {
    if (!readFileSync(licensePath).equals(rootLicense)) {
      errors.push(manifest.name + ': LICENSE differs from the root license')
    }
  } else if (manifest.private !== true) {
    errors.push(manifest.name + ': missing LICENSE')
  }
}

checkProject(root)

for (const workspace of ['apps', 'packages']) {
  const directory = join(root, workspace)

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      checkProject(join(directory, entry.name))
    }
  }
}

const dependencies = JSON.parse(
  execFileSync('pnpm', ['-r', 'licenses', 'list', '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  }),
)

for (const [expression, packages] of Object.entries(dependencies)) {
  if (!knownExpressions.has(expression)) {
    for (const dependency of packages) {
      errors.push(dependency.name + ': license requires review (' + expression + ')')
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(error)
  }

  process.exitCode = 1
} else {
  console.log('Workspace licenses are consistent with the root license.')
  console.log('All dependency license expressions are recognized.')
}
