import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { resolve } from 'node:path'
import process from 'node:process'

const root = resolve(import.meta.dirname, '..')
const [base, head] = process.argv.slice(2)

if (!base || !head || process.argv.length !== 4) {
  throw new Error('Expected base and head Git references')
}

function resolveCommit(reference) {
  return execFileSync(
    'git',
    ['rev-parse', '--verify', '--end-of-options', reference + '^{commit}'],
    {
      cwd: root,
      encoding: 'utf8',
    },
  ).trim()
}

const baseCommit = resolveCommit(base)
const headCommit = resolveCommit(head)

const standalone = process.env.DEANSU_STANDALONE_TURBO === 'true'
const command = standalone ? 'npm' : 'pnpm'
const args = standalone
  ? ['exec', '--yes', '--package=turbo@2.11.17', '--', 'turbo']
  : ['exec', 'turbo']

const result = JSON.parse(
  execFileSync(command, [...args, 'run', 'build', '--affected', '--dry=json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      TURBO_SCM_BASE: baseCommit,
      TURBO_SCM_HEAD: headCommit,
    },
  }),
)

if (!Array.isArray(result.packages)) {
  throw new Error('Invalid Turborepo affected package response')
}

const changedFiles = execFileSync(
  'git',
  ['diff', '--name-only', '--no-renames', '-z', baseCommit, headCommit, '--'],
  {
    cwd: root,
    encoding: 'utf8',
  },
).split('\0')

const sharedBuildChanged = changedFiles.some((file) =>
  [
    'LICENSE',
    'package.json',
    'pnpm-workspace.yaml',
    'tsconfig.base.json',
    'turbo.json',
    'scripts/generate-licenses.mjs',
    '.github/actions/setup-workspace/action.yml',
  ].includes(file),
)

console.log(
  JSON.stringify({
    website:
      sharedBuildChanged ||
      changedFiles.includes('CHANGELOG.md') ||
      changedFiles.includes('vercel.json') ||
      changedFiles.includes('scripts/affected-previews.mjs') ||
      changedFiles.includes('scripts/ignore-website-build.mjs') ||
      result.packages.includes('@deansu/website'),
    storybook: sharedBuildChanged || result.packages.includes('@deansu/storybook'),
  }),
)
