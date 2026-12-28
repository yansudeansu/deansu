import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { discoverProject, type ProjectDiscoveryOptions } from '../src/discovery.js'

const directories: string[] = []

async function createProject(files: Readonly<Record<string, string>>): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-gitignore-'))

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
  const result = await discoverProject(directory, {
    ...options,
    selectLanguageId: (path) => {
      if (path.endsWith('.css')) return 'css'
      if (path.endsWith('.html')) return 'html'

      return undefined
    },
  })

  return {
    paths: result.documents.map(({ uri }) =>
      relative(directory, fileURLToPath(uri)).split(sep).join('/'),
    ),
    diagnostics: result.diagnostics,
  }
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('Gitignore discovery', () => {
  it('respects root ignore rules by default', async () => {
    const directory = await createProject({
      '.gitignore': '*.css\n!keep.css\n/generated/\n',
      'styles.css': '.ignored {}',
      'keep.css': '.kept {}',
      'src/keep.css': '.kept {}',
      'generated/page.html': '<div></div>',
      'src/generated/page.html': '<div></div>',
    })

    expect(await discover(directory)).toEqual({
      paths: ['keep.css', 'src/generated/page.html', 'src/keep.css'],
      diagnostics: [],
    })
  })

  it('applies nested rules relative to their own directory', async () => {
    const directory = await createProject({
      'src/.gitignore': '/local.css\nassets/**\n*.test.css\n',
      'src/local.css': '.ignored {}',
      'src/nested/local.css': '.kept {}',
      'src/assets/styles.css': '.ignored {}',
      'src/nested/assets/styles.css': '.kept {}',
      'src/nested/styles.test.css': '.ignored {}',
      'other/local.css': '.kept {}',
      'other/styles.test.css': '.kept {}',
    })

    expect(await discover(directory)).toEqual({
      paths: [
        'other/local.css',
        'other/styles.test.css',
        'src/nested/assets/styles.css',
        'src/nested/local.css',
      ],
      diagnostics: [],
    })
  })

  it('preserves inherited file rules inside re-included directories', async () => {
    const directory = await createProject({
      '.gitignore': 'generated/\n*.css\n',
      'src/.gitignore': '!generated/\n!keep.css\n',
      'src/generated/page.html': '<div></div>',
      'src/generated/styles.css': '.ignored {}',
      'src/generated/keep.css': '.kept {}',
      'other/generated/page.html': '<div></div>',
      'other/keep.css': '.ignored {}',
    })

    expect(await discover(directory)).toEqual({
      paths: ['src/generated/keep.css', 'src/generated/page.html'],
      diagnostics: [],
    })
  })

  it('does not re-include files beneath an ignored parent', async () => {
    const directory = await createProject({
      '.gitignore': 'generated/\n!generated/keep.css\n',
      'generated/.gitignore': '!keep.css\n',
      'generated/keep.css': '.ignored {}',
      'styles.css': '.kept {}',
    })

    expect(await discover(directory)).toEqual({
      paths: ['styles.css'],
      diagnostics: [],
    })
  })

  it('preserves escaped patterns and trailing spaces', async () => {
    const directory = await createProject({
      'src/.gitignore': '\\#literal.css\n\\!literal.css\ntrailing.css   \n',
      'src/#literal.css': '.ignored {}',
      'src/!literal.css': '.ignored {}',
      'src/trailing.css': '.ignored {}',
      'src/styles.css': '.kept {}',
    })

    expect(await discover(directory)).toEqual({
      paths: ['src/styles.css'],
      diagnostics: [],
    })
  })

  it('preserves directory rule scope when trailing spaces are present', async () => {
    const directory = await createProject({
      'src/.gitignore': 'generated/   \n',
      'src/generated/styles.css': '.ignored {}',
      'src/nested/generated/styles.css': '.ignored {}',
      'src/styles.css': '.kept {}',
    })

    expect(await discover(directory)).toEqual({
      paths: ['src/styles.css'],
      diagnostics: [],
    })
  })

  it('handles directory names containing glob metacharacters', async () => {
    const directory = await createProject({
      'src[1]/.gitignore': '*.css\n',
      'src[1]/styles.css': '.ignored {}',
      'src1/styles.css': '.kept {}',
    })

    expect(await discover(directory)).toEqual({
      paths: ['src1/styles.css'],
      diagnostics: [],
    })
  })

  it('inherits ancestor rules within a Git repository', async () => {
    const directory = await createProject({
      '.git/HEAD': 'ref: refs/heads/main\n',
      '.gitignore': '*.css\n',
      'apps/.gitignore': '!keep.css\n',
      'apps/site/styles.css': '.ignored {}',
      'apps/site/keep.css': '.kept {}',
      'outside/keep.css': '.outside {}',
    })

    expect(await discover(join(directory, 'apps/site'))).toEqual({
      paths: ['keep.css'],
      diagnostics: [],
    })
  })

  it('recognizes Git worktree markers', async () => {
    const directory = await createProject({
      '.git': 'gitdir: /unused/worktree\n',
      '.gitignore': '*.css\n',
      'src/styles.css': '.ignored {}',
      'src/page.html': '<div></div>',
    })

    expect(await discover(join(directory, 'src'))).toEqual({
      paths: ['page.html'],
      diagnostics: [],
    })
  })

  it('does not inherit ancestor rules outside a Git repository', async () => {
    const directory = await createProject({
      '.gitignore': '*.css\n',
      'src/styles.css': '.kept {}',
    })

    expect(await discover(join(directory, 'src'))).toEqual({
      paths: ['styles.css'],
      diagnostics: [],
    })
  })

  it('does not inherit ancestor rules across a symbolic-link boundary', async () => {
    const directory = await createProject({
      '.git/HEAD': 'ref: refs/heads/main\n',
      '.gitignore': '*.css\n',
      'actual/src/styles.css': '.kept {}',
    })

    await symlink(join(directory, 'actual'), join(directory, 'linked'), 'dir')

    expect(await discover(join(directory, 'linked/src'))).toEqual({
      paths: ['styles.css'],
      diagnostics: [],
    })
  })

  it('does not discover sources inside an ignored analysis root', async () => {
    const directory = await createProject({
      '.git/HEAD': 'ref: refs/heads/main\n',
      '.gitignore': 'generated/\n',
      'generated/styles.css': '.ignored {}',
    })

    expect(await discover(join(directory, 'generated'))).toEqual({
      paths: [],
      diagnostics: [],
    })
  })

  it('supports disabling Gitignore without disabling other exclusions', async () => {
    const directory = await createProject({
      'deansu.config.json': JSON.stringify({
        discovery: {
          respectGitignore: false,
          exclude: ['excluded/**'],
        },
      }),
      '.gitignore': '*.css\n',
      'styles.css': '.kept {}',
      'excluded/styles.css': '.ignored {}',
      'node_modules/styles.css': '.ignored {}',
    })

    expect(await discover(directory)).toEqual({
      paths: ['styles.css'],
      diagnostics: [],
    })

    expect(await discover(directory, { respectGitignore: true })).toEqual({
      paths: [],
      diagnostics: [],
    })
  })

  it('reports oversized ignore files and continues discovery', async () => {
    const directory = await createProject({
      '.gitignore': ' '.repeat(1024 * 1024 + 1),
      'styles.css': '.kept {}',
    })

    const result = await discover(directory)

    expect(result.paths).toEqual(['styles.css'])
    expect(result.diagnostics).toMatchObject([
      { code: 'node-invalid-gitignore', severity: 'warning' },
    ])
  })

  it('does not follow symbolic links to ignore files', async () => {
    const directory = await createProject({
      'rules.txt': '*.css\n',
      'styles.css': '.kept {}',
    })

    await symlink(join(directory, 'rules.txt'), join(directory, '.gitignore'))

    const result = await discover(directory)

    expect(result.paths).toEqual(['styles.css'])
    expect(result.diagnostics).toMatchObject([
      { code: 'node-invalid-gitignore', severity: 'warning' },
    ])

    expect(await discover(directory, { respectGitignore: false })).toEqual({
      paths: ['styles.css'],
      diagnostics: [],
    })
  })
})
