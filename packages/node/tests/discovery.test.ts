import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import {
  discoverProject as discoverNodeProject,
  type ProjectDiscoveryOptions,
} from '../src/discovery.js'
import { defaultMaxFileBytes } from '../src/source-loader.js'

function discoverProject(
  directory: string,
  options: Omit<ProjectDiscoveryOptions, 'selectLanguageId'> = {},
) {
  return discoverNodeProject(directory, {
    ...options,
    selectLanguageId: (relativePath) => {
      const path = relativePath.toLowerCase()

      if (path.endsWith('.css')) {
        return 'css'
      }

      if (path.endsWith('.html')) {
        return 'html'
      }

      return undefined
    },
  })
}

const directories: string[] = []

async function createProject(files: Readonly<Record<string, string>> = {}): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-discovery-'))

  directories.push(directory)

  await Promise.all(
    Object.entries(files).map(async ([name, content]) => {
      const filePath = join(directory, name)

      await mkdir(dirname(filePath), { recursive: true })
      await writeFile(filePath, content, 'utf8')
    }),
  )

  return directory
}

function fileUri(directory: string, name: string): string {
  return pathToFileURL(join(directory, name)).href
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('discoverProject', () => {
  it('discovers supported source documents recursively in deterministic order', async () => {
    const directory = await createProject({
      'z.css': '.last {}',
      'index.html': '<main></main>',
      'src/theme.CSS': '.theme {}',
      'src/page.HTML': '<article></article>',
      'src/button.css': '.button {}',
      'src/component.vue': '<template></template>',
      'src/styles.scss': '$color: red;',
      'src/styles.css.map': '{}',
      'README.md': '# Example',
    })

    expect(await discoverProject(directory)).toEqual({
      rootUri: pathToFileURL(directory).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: {
        workspace: true,
        dependencies: true,
      },
      maxFileBytes: 1024 * 1024,
      respectGitignore: true,
      diagnostics: [],
      documents: [
        {
          uri: fileUri(directory, 'index.html'),
          languageId: 'html',
          content: '<main></main>',
        },
        {
          uri: fileUri(directory, 'src/button.css'),
          languageId: 'css',
          content: '.button {}',
        },
        {
          uri: fileUri(directory, 'src/page.HTML'),
          languageId: 'html',
          content: '<article></article>',
        },
        {
          uri: fileUri(directory, 'src/theme.CSS'),
          languageId: 'css',
          content: '.theme {}',
        },
        {
          uri: fileUri(directory, 'z.css'),
          languageId: 'css',
          content: '.last {}',
        },
      ],
    })
  })

  it('excludes dependencies and generated output at any depth', async () => {
    const directory = await createProject({
      'src/styles.css': '.button {}',
      'node_modules/example/styles.css': '.dependency {}',
      'packages/app/node_modules/example/index.html': '<main></main>',
      'packages/app/dist/styles.css': '.generated {}',
      'build/index.html': '<main></main>',
      'coverage/index.html': '<main></main>',
      '.git/styles.css': '.git {}',
      '.hidden/.cache/styles.css': '.cache {}',
    })

    const result = await discoverProject(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([fileUri(directory, 'src/styles.css')])

    expect(result.diagnostics).toEqual([])
  })

  it('respects additional file and directory exclusion patterns', async () => {
    const directory = await createProject({
      'src/styles.css': '.button {}',
      'src/styles.test.css': '.test {}',
      'examples/index.html': '<main></main>',
      'src/generated/styles.css': '.generated {}',
      'node_modules/example/styles.css': '.dependency {}',
    })

    const result = await discoverProject(directory, {
      exclude: ['**/*.test.css', 'examples/**', '**/generated/**'],
    })

    expect(result.documents.map(({ uri }) => uri)).toEqual([fileUri(directory, 'src/styles.css')])

    expect(result.diagnostics).toEqual([])
  })

  it('discovers authored files within non-excluded hidden directories', async () => {
    const directory = await createProject({
      '.config/styles.css': '.example {}',
    })

    const result = await discoverProject(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      fileUri(directory, '.config/styles.css'),
    ])
  })

  it('supports relative project paths', async () => {
    const directory = await createProject({
      'index.html': '<main></main>',
    })

    const result = await discoverProject(relative(process.cwd(), directory))

    expect(result.rootUri).toBe(pathToFileURL(directory).href)
    expect(result.documents.map(({ uri }) => uri)).toEqual([fileUri(directory, 'index.html')])
  })

  it('handles empty projects', async () => {
    const directory = await createProject()

    expect(await discoverProject(directory)).toEqual({
      rootUri: pathToFileURL(directory).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: {
        workspace: true,
        dependencies: true,
      },
      maxFileBytes: 1024 * 1024,
      respectGitignore: true,
      documents: [],
      diagnostics: [],
    })
  })

  it('reports oversized files and continues discovering other documents', async () => {
    const directory = await createProject({
      'large.css': '123456789',
      'small.css': '.a {}',
    })

    const result = await discoverProject(directory, {
      maxFileBytes: 8,
    })

    expect(result.documents.map(({ uri }) => uri)).toEqual([fileUri(directory, 'small.css')])

    expect(result.diagnostics).toMatchObject([
      {
        uri: fileUri(directory, 'large.css'),
        code: 'node-file-too-large',
        severity: 'warning',
      },
    ])
  })

  it('enforces the default file size limit', async () => {
    const directory = await createProject({
      'large.css': ' '.repeat(defaultMaxFileBytes + 1),
    })

    const result = await discoverProject(directory)

    expect(result.documents).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'node-file-too-large',
        severity: 'warning',
      },
    ])
  })

  it('reports missing project directories', async () => {
    const directory = await createProject()
    const missing = join(directory, 'missing')

    expect(await discoverProject(missing)).toEqual({
      rootUri: pathToFileURL(missing).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: {
        workspace: true,
        dependencies: true,
      },
      maxFileBytes: 1024 * 1024,
      respectGitignore: true,
      documents: [],
      diagnostics: [
        {
          uri: pathToFileURL(missing).href,
          code: 'node-unreadable-directory',
          message: 'Unable to read project directory',
          severity: 'error',
          source: 'node',
        },
      ],
    })
  })

  it('rejects a regular file as the project root', async () => {
    const directory = await createProject({
      'styles.css': '.example {}',
    })

    const result = await discoverProject(join(directory, 'styles.css'))

    expect(result.documents).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        uri: fileUri(directory, 'styles.css'),
        code: 'node-not-directory',
        severity: 'error',
      },
    ])
  })

  it('does not follow symbolic links to files or directories', async () => {
    const directory = await createProject({
      'styles.css': '.local {}',
    })

    const external = await createProject({
      'external.css': '.external {}',
    })

    await symlink(join(external, 'external.css'), join(directory, 'linked.css'), 'file')

    await symlink(external, join(directory, 'linked-directory'), 'dir')
    await symlink(directory, join(directory, 'cycle'), 'dir')

    const result = await discoverProject(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([fileUri(directory, 'styles.css')])

    expect(result.diagnostics).toEqual([])
  })

  it('rejects symbolic links as project roots', async () => {
    const directory = await createProject()
    const target = await createProject({
      'styles.css': '.example {}',
    })

    const linked = join(directory, 'linked-project')

    await symlink(target, linked, 'dir')

    const result = await discoverProject(linked)

    expect(result.documents).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'node-not-directory',
        severity: 'error',
      },
    ])
  })

  it('validates the file size limit even for empty projects', async () => {
    const directory = await createProject()

    await expect(discoverProject(directory, { maxFileBytes: 0 })).rejects.toThrow(RangeError)
  })
})

describe('configurable language selection', () => {
  it('supports framework and styling language identifiers', async () => {
    const directory = await createProject({
      'Card.vue': '<template></template>',
      'styles.scss': '$color: red;',
      'Button.tsx': 'export const Button = () => null',
      'README.md': '# Example',
    })

    const languages: Readonly<Record<string, string>> = {
      'Card.vue': 'vue',
      'styles.scss': 'scss',
      'Button.tsx': 'typescriptreact',
    }

    const result = await discoverNodeProject(directory, {
      selectLanguageId: (relativePath) => languages[relativePath],
    })

    expect(result.documents.map(({ languageId }) => languageId)).toEqual([
      'typescriptreact',
      'vue',
      'scss',
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('supports custom language identifiers', async () => {
    const directory = await createProject({
      'component.custom': 'example content',
    })

    const result = await discoverNodeProject(directory, {
      selectLanguageId: () => 'custom-framework',
    })

    expect(result.documents).toEqual([
      {
        uri: fileUri(directory, 'component.custom'),
        languageId: 'custom-framework',
        content: 'example content',
      },
    ])
  })

  it('provides project-relative paths to the language selector', async () => {
    const directory = await createProject({
      'components/card.html': '<article></article>',
      'pages/card.html': '<main></main>',
    })

    const paths: string[] = []

    const result = await discoverNodeProject(directory, {
      selectLanguageId: (relativePath) => {
        paths.push(relativePath)

        return relativePath.startsWith('components/') ? 'html' : undefined
      },
    })

    expect(paths).toEqual(['components/card.html', 'pages/card.html'])

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      fileUri(directory, 'components/card.html'),
    ])
  })

  it('does not select languages for excluded files or directories', async () => {
    const directory = await createProject({
      'src/Card.vue': '<template></template>',
      'src/Card.test.vue': '<template></template>',
      'generated/Card.vue': '<template></template>',
      'node_modules/example/Card.vue': '<template></template>',
    })

    const paths: string[] = []

    const result = await discoverNodeProject(directory, {
      exclude: ['**/*.test.vue', 'generated/**'],
      selectLanguageId: (relativePath) => {
        paths.push(relativePath)

        return 'vue'
      },
    })

    expect(paths).toEqual(['src/Card.vue'])

    expect(result.documents.map(({ uri }) => uri)).toEqual([fileUri(directory, 'src/Card.vue')])
  })

  it('supports selectors that reject every source file', async () => {
    const directory = await createProject({
      'styles.css': '.example {}',
      'Card.vue': '<template></template>',
    })

    expect(
      await discoverNodeProject(directory, {
        selectLanguageId: () => undefined,
      }),
    ).toEqual({
      rootUri: pathToFileURL(directory).href,
      isExcluded: expect.any(Function),
      isExplicitlyExcluded: expect.any(Function),
      resources: {
        workspace: true,
        dependencies: true,
      },
      maxFileBytes: 1024 * 1024,
      respectGitignore: true,
      documents: [],
      diagnostics: [],
    })
  })
})
