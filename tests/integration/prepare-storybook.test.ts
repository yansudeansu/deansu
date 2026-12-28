import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, '../../scripts/prepare-storybook.mjs')
const html = '<html><head><title>Storybook</title></head><body></body></html>'

let directory: string

const commit = 'a'.repeat(40)

function prepare(environment: string) {
  execFileSync(process.execPath, [script, directory, environment, commit], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'deansu-storybook-'))

  for (const filename of ['index.html', 'iframe.html']) {
    writeFileSync(join(directory, filename), html)
  }

  for (const filename of [
    'index.json',
    'LICENSE',
    'THIRD-PARTY-LICENSES.txt',
    'bundled-licenses.json',
  ]) {
    writeFileSync(join(directory, filename), 'Fixture content')
  }
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

describe('Storybook publication preparation', () => {
  it('preserves stable HTML', () => {
    prepare('stable')

    for (const filename of ['index.html', 'iframe.html']) {
      expect(readFileSync(join(directory, filename), 'utf8')).toBe(html)
    }
  })

  it.each([
    ['develop', 'Development'],
    ['pr-123', 'PR-123'],
  ])('identifies the %s environment', (environment, label) => {
    prepare(environment)

    for (const filename of ['index.html', 'iframe.html']) {
      const result = readFileSync(join(directory, filename), 'utf8')

      expect(result).toContain('<meta name="robots" content="noindex, nofollow" />')
      expect(result).toContain(`<title>Storybook — ${label}</title>`)
    }

    expect(readFileSync(join(directory, 'LICENSE'), 'utf8')).toBe('Fixture content')
  })

  it('records the deployed source commit', () => {
    prepare('develop')

    expect(JSON.parse(readFileSync(join(directory, 'deployment.json'), 'utf8'))).toEqual({
      environment: 'develop',
      commit,
    })
  })

  it('rejects missing license notices', () => {
    rmSync(join(directory, 'THIRD-PARTY-LICENSES.txt'))

    expect(() => prepare('develop')).toThrow()
  })

  it('rejects empty license notices', () => {
    writeFileSync(join(directory, 'LICENSE'), '')

    expect(() => prepare('stable')).toThrow()
  })

  it('rejects invalid deployment environments', () => {
    expect(() => prepare('../stable')).toThrow()
  })

  it('rejects symbolic links', () => {
    symlinkSync(join(directory, 'LICENSE'), join(directory, 'linked-license'))

    expect(() => prepare('develop')).toThrow()
  })

  it.each(['.git', '.gitattributes', '.gitmodules', '.GIT'])(
    'rejects Git metadata: %s',
    (filename) => {
      writeFileSync(join(directory, filename), 'Unexpected metadata')

      expect(() => prepare('develop')).toThrow()
    },
  )

  it.each([
    '.env',
    '.env.production',
    '.ENV.local',
    '.vercel',
    '.npmrc',
    '.netrc',
    '.git-credentials',
    'id_rsa',
    'id_ed25519',
    'private.pem',
    'private.key',
    'certificate.p12',
    'certificate.pfx',
    'bundle.js.map',
  ])('rejects potentially sensitive distribution files: %s', (filename) => {
    writeFileSync(join(directory, filename), 'Fixture content')

    expect(() => prepare('develop')).toThrow()
  })

  it('rejects sensitive files in nested asset directories', () => {
    const assets = join(directory, 'assets')

    mkdirSync(assets)
    writeFileSync(join(assets, '.env.local'), 'Fixture content')

    expect(() => prepare('develop')).toThrow()
  })

  it('rejects unexpected HTML', () => {
    writeFileSync(join(directory, 'index.html'), 'Invalid HTML')

    expect(() => prepare('develop')).toThrow()
  })
})
