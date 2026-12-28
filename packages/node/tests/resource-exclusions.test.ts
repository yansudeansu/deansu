import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { discoverProject } from '../src/discovery.js'

const directories: string[] = []

async function createProject(exclude: readonly string[] = []) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'deansu-resource-exclusions-')))

  directories.push(root)

  const files = [
    'src/styles.css',
    'dist/styles.css',
    'node_modules/example/styles.css',
    'packages/ui/dist/styles.css',
  ]

  for (const file of files) {
    const path = join(root, file)

    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, '.example {}', 'utf8')
  }

  const discovery = await discoverProject(root, {
    exclude,
    respectGitignore: false,
    selectLanguageId: (path) => (path.endsWith('.css') ? 'css' : undefined),
  })

  return {
    root,
    discovery,
    uri: (path: string) => pathToFileURL(join(root, path)).href,
  }
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('resource exclusions', () => {
  it('distinguishes default exclusions from explicit exclusions', async () => {
    const { discovery, uri } = await createProject()

    for (const path of [
      'dist/styles.css',
      'node_modules/example/styles.css',
      'packages/ui/dist/styles.css',
    ]) {
      expect(discovery.isExcluded(uri(path))).toBe(true)
      expect(discovery.isExplicitlyExcluded(uri(path))).toBe(false)
    }
  })

  it.each(['dist', 'dist/**', 'dist/*.css', '**/styles.css'])(
    'respects explicit exclusion %s',
    async (pattern) => {
      const { discovery, uri } = await createProject([pattern])

      expect(discovery.isExplicitlyExcluded(uri('dist/styles.css'))).toBe(true)
    },
  )

  it('respects explicit exclusions inside installed dependencies', async () => {
    const { discovery, uri } = await createProject(['node_modules/example'])

    expect(discovery.isExplicitlyExcluded(uri('node_modules/example/styles.css'))).toBe(true)
  })

  it('respects nested package directory exclusions', async () => {
    const { discovery, uri } = await createProject(['packages/ui/dist'])

    expect(discovery.isExplicitlyExcluded(uri('packages/ui/dist/styles.css'))).toBe(true)

    expect(discovery.isExplicitlyExcluded(uri('dist/styles.css'))).toBe(false)
  })

  it('does not apply project exclusions outside the project root', async () => {
    const { discovery, uri } = await createProject(['**/*.css'])

    expect(discovery.isExplicitlyExcluded(uri('../outside/styles.css'))).toBe(false)
  })

  it('does not match non-filesystem URIs', async () => {
    const { discovery } = await createProject(['**/*.css'])

    expect(discovery.isExplicitlyExcluded('https://example.com/styles.css')).toBe(false)
  })
})

describe('effective resource Gitignore policy', () => {
  it.each([
    [true, undefined, true],
    [false, undefined, false],
    [true, false, false],
    [false, true, true],
  ] as const)(
    'resolves configured policy %s with override %s to %s',
    async (configured, override, expected) => {
      const { root } = await createProject()

      await writeFile(
        join(root, 'deansu.config.json'),
        JSON.stringify({
          discovery: {
            respectGitignore: configured,
          },
        }),
        'utf8',
      )

      const discovery = await discoverProject(root, {
        ...(override === undefined ? {} : { respectGitignore: override }),
        selectLanguageId: (path) => (path.endsWith('.css') ? 'css' : undefined),
      })

      expect(discovery.respectGitignore).toBe(expected)
      expect(discovery.diagnostics).toEqual([])
    },
  )
})
