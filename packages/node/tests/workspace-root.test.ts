import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { findWorkspaceRoot } from '../src/workspace-root.js'

const directories: string[] = []

async function createProject(files: Readonly<Record<string, string>> = {}): Promise<string> {
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'deansu-workspace-')))

  directories.push(directory)

  await mkdir(join(directory, 'apps/site'), { recursive: true })

  for (const [name, content] of Object.entries(files)) {
    const filePath = join(directory, name)

    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, content, 'utf8')
  }

  return directory
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('findWorkspaceRoot', () => {
  it('recognizes a pnpm workspace', async () => {
    const directory = await createProject({
      'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
    })

    expect(await findWorkspaceRoot(join(directory, 'apps/site'))).toBe(directory)
  })

  it.each([{ workspaces: ['apps/*'] }, { workspaces: { packages: ['apps/*'] } }])(
    'recognizes package.json workspaces',
    async (manifest) => {
      const directory = await createProject({
        'package.json': JSON.stringify(manifest),
      })

      expect(await findWorkspaceRoot(join(directory, 'apps/site'))).toBe(directory)
    },
  )

  it('selects the nearest workspace root', async () => {
    const directory = await createProject({
      'pnpm-workspace.yaml': 'packages: []',
      'apps/pnpm-workspace.yaml': 'packages: []',
    })

    expect(await findWorkspaceRoot(join(directory, 'apps/site'))).toBe(join(directory, 'apps'))
  })

  it('preserves standalone project boundaries', async () => {
    const directory = await createProject({
      'package.json': JSON.stringify({ name: 'standalone' }),
      '.git/HEAD': 'ref: refs/heads/main\n',
    })

    const project = join(directory, 'apps/site')

    expect(await findWorkspaceRoot(project)).toBe(project)
  })

  it('ignores malformed package manifests', async () => {
    const directory = await createProject({
      'package.json': '{ invalid json',
    })

    const project = join(directory, 'apps/site')

    expect(await findWorkspaceRoot(project)).toBe(project)
  })

  it('does not follow symbolic links to workspace markers', async () => {
    const directory = await createProject({
      'workspace.yaml': 'packages: []',
    })

    await symlink(join(directory, 'workspace.yaml'), join(directory, 'pnpm-workspace.yaml'))

    const project = join(directory, 'apps/site')

    expect(await findWorkspaceRoot(project)).toBe(project)
  })
})
