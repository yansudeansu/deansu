import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { discoverProject, type ProjectDiscoveryOptions } from '../src/discovery.js'

const directories: string[] = []

async function createProject(files: Readonly<Record<string, string>>): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-configuration-'))

  directories.push(directory)

  for (const [name, content] of Object.entries(files)) {
    const filePath = join(directory, name)

    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, content, 'utf8')
  }

  return directory
}

async function discover(
  directory: string,
  options: Omit<ProjectDiscoveryOptions, 'selectLanguageId'> = {},
) {
  return discoverProject(directory, {
    ...options,
    selectLanguageId: (path) => {
      if (path.endsWith('.css')) return 'css'
      if (path.endsWith('.html')) return 'html'

      return undefined
    },
  })
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('project configuration', () => {
  it('enables resource acquisition by default', async () => {
    const directory = await createProject({
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.resources).toEqual({
      workspace: true,
      dependencies: true,
    })
    expect(result.maxFileBytes).toBe(1024 * 1024)
    expect(result.diagnostics).toEqual([])
  })

  it('applies resource configuration independently of discovery', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        resources: {
          workspace: false,
          dependencies: false,
        },
      }),
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.resources).toEqual({
      workspace: false,
      dependencies: false,
    })
    expect(result.documents).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it('allows individual resource policy overrides', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        discovery: { maxFileBytes: 512 },
        resources: {
          workspace: false,
          dependencies: false,
        },
      }),
      'styles.css': '.example {}',
    })

    const result = await discover(directory, {
      resources: { workspace: true },
      maxFileBytes: 1024,
    })

    expect(result.resources).toEqual({
      workspace: true,
      dependencies: false,
    })
    expect(result.maxFileBytes).toBe(1024)
    expect(result.diagnostics).toEqual([])
  })

  it('defaults omitted resource policies independently', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        resources: { dependencies: false },
      }),
    })

    const result = await discover(directory)

    expect(result.resources).toEqual({
      workspace: true,
      dependencies: false,
    })
    expect(result.diagnostics).toEqual([])
  })

  it('applies configured inclusion, exclusion and language filters', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        discovery: {
          include: ['src/**'],
          exclude: ['**/*.test.css'],
          languages: ['css'],
        },
      }),
      'src/styles.css': '.example {}',
      'src/nested/styles.css': '.nested {}',
      'src/styles.test.css': '.test {}',
      'src/page.html': '<div></div>',
      'other/styles.css': '.other {}',
      'src/node_modules/example/styles.css': '.dependency {}',
    })

    const result = await discover(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'src/nested/styles.css')).href,
      pathToFileURL(join(directory, 'src/styles.css')).href,
    ])
    expect(result.diagnostics).toEqual([])
  })

  it('allows explicit options to replace configuration values', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        discovery: {
          include: ['other/**'],
          exclude: ['**/*.css'],
          languages: ['html'],
          maxFileBytes: 1,
        },
      }),
      'src/styles.css': '.example {}',
    })

    const result = await discover(directory, {
      include: ['src/**'],
      exclude: [],
      languages: ['css'],
      maxFileBytes: 1024,
    })

    expect(result.documents).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it('applies the configured source size limit', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        discovery: { maxFileBytes: 4 },
      }),
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toEqual([])
    expect(result.diagnostics).toMatchObject([{ code: 'node-file-too-large', severity: 'warning' }])
  })

  it.each(['include', 'languages'] as const)(
    'selects no documents when %s is empty',
    async (property) => {
      const directory = await createProject({
        'deansu.config.json': JSON.stringify({
          discovery: { [property]: [] },
        }),
        'styles.css': '.example {}',
      })

      const result = await discover(directory)

      expect(result.documents).toEqual([])
      expect(result.diagnostics).toEqual([])
    },
  )

  it('preserves hidden sources when inclusion is omitted', async () => {
    const directory = await createProject({
      'deansu.config.json': '{}',
      '.hidden/styles.css': '.example {}',
      '.hidden.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toHaveLength(2)
    expect(result.diagnostics).toEqual([])
  })

  it('does not load nested project configuration', async () => {
    const directory = await createProject({
      'src/deansu.config.json': 'invalid JSON',
      'src/styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    '{',
    'null',
    '[]',
    '{"unknown":true}',
    '{"discovery":null}',
    '{"resources":null}',
    '{"resources":[]}',
    '{"resources":{"unknown":true}}',
    '{"resources":{"workspace":"false"}}',
    '{"resources":{"dependencies":1}}',
    '{"resources":{"workspace":null}}',
    '{"discovery":{"unknown":true}}',
    '{"discovery":{"respectGitignore":"false"}}',
    '{"discovery":{"include":"src/**"}}',
    '{"discovery":{"exclude":[42]}}',
    '{"discovery":{"languages":[""]}}',
    '{"discovery":{"maxFileBytes":0}}',
    '{"discovery":{"maxFileBytes":1.5}}',
  ])('rejects invalid configuration: %s', async (content) => {
    const directory = await createProject({
      'deansu.config.json': content,
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        uri: pathToFileURL(join(directory, 'deansu.config.json')).href,
        code: 'node-invalid-configuration',
        severity: 'error',
      },
    ])
  })

  it.each([{}, { moduleStylesheetProfile: 'retained-static-imports' }])(
    'rejects unsupported filesystem analysis configuration: %j',
    async (analysis) => {
      const directory = await createProject({
        'deansu.config.json': JSON.stringify({ analysis }),
        'styles.css': '.example {}',
      })

      const result = await discover(directory)

      expect(result.documents).toEqual([])
      expect(result.diagnostics).toMatchObject([
        {
          uri: pathToFileURL(join(directory, 'deansu.config.json')).href,
          code: 'node-invalid-configuration',
          severity: 'error',
          source: 'node',
          message: 'Unknown configuration property: analysis',
        },
      ])
    },
  )

  it('rejects unsupported analysis configuration alongside supported settings', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        discovery: { languages: ['css'] },
        resources: { dependencies: false },
        analysis: { moduleStylesheetProfile: 'retained-static-imports' },
      }),
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'node-invalid-configuration',
        severity: 'error',
        message: 'Unknown configuration property: analysis',
      },
    ])
  })

  it('rejects unsupported analysis configuration regardless of profile value', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        analysis: { moduleStylesheetProfile: 'unknown' },
      }),
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'node-invalid-configuration',
        severity: 'error',
        message: 'Unknown configuration property: analysis',
      },
    ])
  })

  it('resumes ordinary discovery after unsupported analysis configuration is removed', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        analysis: { moduleStylesheetProfile: 'retained-static-imports' },
      }),
      'styles.css': '.example {}',
    })

    const unsupported = await discover(directory)

    expect(unsupported.documents).toEqual([])
    expect(unsupported.diagnostics).toMatchObject([
      { code: 'node-invalid-configuration', severity: 'error' },
    ])

    await writeFile(
      join(directory, 'deansu.config.json'),
      JSON.stringify({
        discovery: { languages: ['css'] },
        resources: { dependencies: false },
      }),
      'utf8',
    )

    const restored = await discover(directory)

    expect(restored.documents).toHaveLength(1)
    expect(restored.resources).toEqual({
      workspace: true,
      dependencies: false,
    })
    expect(restored.diagnostics).toEqual([])
  })

  it('rejects oversized configuration files', async () => {
    const directory = await createProject({
      'deansu.config.json': ' '.repeat(1024 * 1024 + 1),
      'styles.css': '.example {}',
    })

    const result = await discover(directory)

    expect(result.documents).toEqual([])
    expect(result.diagnostics).toMatchObject([
      { code: 'node-invalid-configuration', severity: 'error' },
    ])
  })

  it('rejects symbolic links to configuration files', async () => {
    const directory = await createProject({
      'configuration.json': '{}',
      'styles.css': '.example {}',
    })

    await symlink(join(directory, 'configuration.json'), join(directory, 'deansu.config.json'))

    const result = await discover(directory)

    expect(result.documents).toEqual([])
    expect(result.diagnostics).toMatchObject([
      { code: 'node-invalid-configuration', severity: 'error' },
    ])
  })
})
