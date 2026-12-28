import { execFileSync, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '../..')
const directory = mkdtempSync(join(tmpdir(), 'deansu-previews-'))
let base: string

function git(...args: string[]) {
  return execFileSync('git', args, {
    cwd: directory,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

function write(path: string, content: string) {
  const destination = join(directory, path)

  mkdirSync(dirname(destination), { recursive: true })
  writeFileSync(destination, content)
}

function writePackage(path: string, name: string, dependencies: string[] = []) {
  write(
    path + '/package.json',
    JSON.stringify({
      name,
      version: '0.0.0',
      private: true,
      scripts: { build: 'node --version' },
      dependencies: Object.fromEntries(
        dependencies.map((dependency) => [dependency, 'workspace:*']),
      ),
    }),
  )

  write(path + '/source.ts', 'export const value = 1\n')
}

function detect(from: string, to: string) {
  return JSON.parse(
    execFileSync(process.execPath, [join(directory, 'scripts/affected-previews.mjs'), from, to], {
      cwd: directory,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: join(root, 'node_modules/.bin') + ':' + process.env.PATH,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  )
}

beforeAll(() => {
  git('init', '--quiet')
  git('config', 'user.name', 'Deansu Tests')
  git('config', 'user.email', 'tests@example.invalid')
  git('config', 'commit.gpgsign', 'false')

  write(
    'package.json',
    JSON.stringify({
      name: 'preview-fixture',
      private: true,
      packageManager: 'pnpm@12.30.1',
    }),
  )

  write('pnpm-workspace.yaml', 'packages:\n  - apps/*\n  - packages/*\n')
  write('turbo.json', JSON.stringify({ tasks: { build: { dependsOn: ['^build'] } } }))

  writePackage('packages/ui', '@deansu/ui')
  writePackage('packages/cli', '@deansu/cli')
  writePackage('apps/website', '@deansu/website', ['@deansu/ui'])
  writePackage('apps/storybook', '@deansu/storybook', ['@deansu/ui'])

  mkdirSync(join(directory, 'scripts'))

  copyFileSync(
    join(root, 'scripts/affected-previews.mjs'),
    join(directory, 'scripts/affected-previews.mjs'),
  )

  copyFileSync(
    join(root, 'scripts/ignore-website-build.mjs'),
    join(directory, 'scripts/ignore-website-build.mjs'),
  )

  execFileSync('pnpm', ['install', '--lockfile-only', '--offline', '--ignore-scripts'], {
    cwd: directory,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  git('add', '.')
  git('commit', '--quiet', '-m', 'Initial workspace')

  base = git('rev-parse', 'HEAD')
}, 30_000)

afterAll(() => {
  rmSync(directory, { recursive: true, force: true })
})

describe('Affected preview detection', () => {
  it.each([
    ['apps/website/source.ts', true, false],
    ['apps/storybook/source.ts', false, true],
    ['packages/ui/source.ts', true, true],
    ['packages/cli/source.ts', false, false],
    ['LICENSE', true, true],
    ['CHANGELOG.md', true, false],
    ['vercel.json', true, false],
    ['scripts/affected-previews.mjs', true, false],
    ['scripts/ignore-website-build.mjs', true, false],
    ['docs/development/example.md', false, false],
  ])(
    'detects changes to %s',
    (path, website, storybook) => {
      git('reset', '--hard', base)
      git('clean', '-fd')

      if (path.startsWith('scripts/')) {
        appendFileSync(join(directory, path), '\n// Changed content\n')
      } else {
        write(path, 'Changed content\n')
      }

      git('add', '.')
      git('commit', '--quiet', '-m', 'Change preview input')

      expect(detect(base, 'HEAD')).toEqual({ website, storybook })
    },
    30_000,
  )

  it('skips unchanged references', () => {
    expect(detect(base, base)).toEqual({
      website: false,
      storybook: false,
    })
  })

  it('rejects invalid Git references', () => {
    expect(() => detect('missing-reference', base)).toThrow()
  })
})

describe('Vercel website build decisions', () => {
  function decision(branch: string, previous: string, head: string) {
    const result = spawnSync(
      process.execPath,
      [join(directory, 'scripts/ignore-website-build.mjs')],
      {
        cwd: directory,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: join(root, 'node_modules/.bin') + ':' + process.env.PATH,
          DEANSU_STANDALONE_TURBO: 'false',
          VERCEL_GIT_COMMIT_REF: branch,
          VERCEL_GIT_PREVIOUS_SHA: previous,
          VERCEL_GIT_COMMIT_SHA: head,
        },
      },
    )

    return result.status
  }

  it.each(['master', 'develop'])('preserves %s deployments', (branch) => {
    expect(decision(branch, base, base)).toBe(1)
  })

  it('skips unchanged previews', () => {
    expect(decision('feature', base, base)).toBe(0)
  })

  it('allows builds when comparison references are invalid', () => {
    expect(decision('feature', 'missing-reference', base)).toBe(1)
  })

  it('allows builds when deployment metadata is unavailable', () => {
    expect(decision('', '', '')).toBe(1)
  })

  it.each([
    ['apps/website/source.ts', 1],
    ['packages/ui/source.ts', 1],
    ['apps/storybook/source.ts', 0],
    ['packages/cli/source.ts', 0],
  ] as const)('handles preview changes to %s', (path, expected) => {
    git('reset', '--hard', base)
    git('clean', '-fd')

    write(path, 'Changed content' + String.fromCharCode(10))

    git('add', '.')
    git('commit', '--quiet', '-m', 'Change preview input')

    expect(decision('feature', base, git('rev-parse', 'HEAD'))).toBe(expected)
  })

  it('uses the development merge base for first previews', () => {
    git('update-ref', 'refs/remotes/origin/develop', base)

    expect(decision('feature', '', base)).toBe(0)
  })
})
