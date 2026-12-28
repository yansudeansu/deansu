import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { discoverProject } from '../src/discovery.js'

const directories: string[] = []

async function createDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-discovery-'))

  directories.push(directory)

  return directory
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('CLI discovery compatibility', () => {
  it('preserves oversized file diagnostics', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'styles.css')

    await writeFile(filePath, '12345', 'utf8')

    expect(await discoverProject(directory, { maxFileBytes: 4 })).toEqual({
      rootUri: pathToFileURL(directory).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: { workspace: true, dependencies: true },
      maxFileBytes: 4,
      respectGitignore: true,
      documents: [],
      diagnostics: [
        {
          uri: pathToFileURL(filePath).href,
          code: 'cli-file-too-large',
          message: 'Source file exceeds the maximum size of 4 bytes',
          severity: 'warning',
          source: 'cli',
        },
      ],
    })
  })

  it('preserves missing directory diagnostics', async () => {
    const directory = await createDirectory()
    const missing = join(directory, 'missing')

    expect(await discoverProject(missing)).toEqual({
      rootUri: pathToFileURL(missing).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: { workspace: true, dependencies: true },
      maxFileBytes: 1048576,
      respectGitignore: true,
      documents: [],
      diagnostics: [
        {
          uri: pathToFileURL(missing).href,
          code: 'cli-unreadable-directory',
          message: 'Unable to read project directory',
          severity: 'error',
          source: 'cli',
        },
      ],
    })
  })

  it('preserves invalid project root diagnostics', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'styles.css')

    await writeFile(filePath, '.example {}', 'utf8')

    expect(await discoverProject(filePath)).toEqual({
      rootUri: pathToFileURL(filePath).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: { workspace: true, dependencies: true },
      maxFileBytes: 1048576,
      respectGitignore: true,
      documents: [],
      diagnostics: [
        {
          uri: pathToFileURL(filePath).href,
          code: 'cli-not-directory',
          message: 'Project path is not a regular directory',
          severity: 'error',
          source: 'cli',
        },
      ],
    })
  })

  it('preserves CSS and HTML discovery alongside framework languages', async () => {
    const directory = await createDirectory()

    await mkdir(join(directory, 'src'))

    await Promise.all([
      writeFile(join(directory, 'src/styles.CSS'), '.example {}', 'utf8'),
      writeFile(join(directory, 'src/index.HTML'), '<main></main>', 'utf8'),
      writeFile(join(directory, 'src/Card.vue'), '<template></template>', 'utf8'),
      writeFile(join(directory, 'src/styles.scss'), '$color: red;', 'utf8'),
    ])

    const result = await discoverProject(directory)

    expect(result.documents.map(({ languageId }) => languageId)).toEqual([
      'vue',
      'html',
      'css',
      'scss',
    ])

    expect(result.diagnostics).toEqual([])
  })
})
