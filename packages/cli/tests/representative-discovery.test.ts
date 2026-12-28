import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

import { discoverProject } from '../src/discovery.js'

const fixturesDirectory = fileURLToPath(
  new URL('../../../tests/fixtures/projects/', import.meta.url),
)

const projects = [
  {
    name: 'dashboard',
    files: [
      'index.html',
      'settings.html',
      'styles/base.css',
      'styles/components.css',
      'styles/theme.css',
    ],
  },
  {
    name: 'editorial',
    files: [
      'article.html',
      'index.html',
      'styles/article.css',
      'styles/layout.css',
      'styles/tokens.css',
    ],
  },
] as const

describe.each(projects)('$name project discovery', ({ name, files }) => {
  it('loads all expected source documents without diagnostics', async () => {
    const directory = join(fixturesDirectory, name)

    const expectedDocuments = await Promise.all(
      files.map(async (file) => {
        const filePath = join(directory, file)

        return {
          uri: pathToFileURL(filePath).href,
          languageId: file.endsWith('.css') ? 'css' : 'html',
          content: await readFile(filePath, 'utf8'),
        }
      }),
    )

    expect(await discoverProject(directory)).toEqual({
      rootUri: pathToFileURL(directory).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: { workspace: true, dependencies: true },
      maxFileBytes: 1048576,
      respectGitignore: true,
      documents: expectedDocuments,
      diagnostics: [],
    })
  })
})
