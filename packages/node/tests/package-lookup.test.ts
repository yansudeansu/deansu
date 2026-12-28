import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { locatePackage } from '../src/package-lookup.js'

const directories: string[] = []

const specifier = {
  packageName: '@example/styles',
  subpath: './styles.css',
}

async function createDirectory(): Promise<string> {
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'deansu-package-lookup-')))

  directories.push(directory)

  return directory
}

async function createProject() {
  const root = await createDirectory()
  const importer = join(root, 'apps/site/src/main.ts')

  await mkdir(dirname(importer), { recursive: true })
  await writeFile(importer, '', 'utf8')

  return { root, importer }
}

async function createPackage(directory: string): Promise<void> {
  await mkdir(directory, { recursive: true })

  await writeFile(
    join(directory, 'package.json'),
    JSON.stringify({
      name: specifier.packageName,
      exports: { './styles.css': './styles.css' },
    }),
    'utf8',
  )
}

async function linkPackage(directory: string, target: string): Promise<void> {
  const link = join(directory, 'node_modules', specifier.packageName)

  await mkdir(dirname(link), { recursive: true })
  await symlink(target, link, 'dir')
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('locatePackage', () => {
  it('locates an installed package in an ancestor directory', async () => {
    const { root, importer } = await createProject()
    const target = join(root, 'node_modules', specifier.packageName)

    await createPackage(target)

    expect(await locatePackage(specifier, importer, root)).toMatchObject({
      kind: 'found',
      package: {
        rootPath: target,
        origin: 'dependency',
      },
    })
  })

  it('locates a linked workspace package', async () => {
    const { root, importer } = await createProject()
    const target = join(root, 'packages/styles')

    await createPackage(target)
    await linkPackage(join(root, 'apps/site'), target)

    expect(await locatePackage(specifier, importer, root)).toMatchObject({
      kind: 'found',
      package: {
        rootPath: target,
        origin: 'workspace',
      },
    })
  })

  it('locates a dependency through a pnpm-style symbolic link', async () => {
    const { root, importer } = await createProject()
    const target = join(root, 'node_modules/.pnpm/styles@1.0.0/node_modules', specifier.packageName)

    await createPackage(target)
    await linkPackage(join(root, 'apps/site'), target)

    expect(await locatePackage(specifier, importer, root)).toMatchObject({
      kind: 'found',
      package: {
        rootPath: target,
        origin: 'dependency',
      },
    })
  })

  it('prefers the nearest installed package', async () => {
    const { root, importer } = await createProject()
    const target = join(root, 'apps/site/node_modules', specifier.packageName)

    await createPackage(target)
    await createPackage(join(root, 'node_modules', specifier.packageName))

    expect(await locatePackage(specifier, importer, root)).toMatchObject({
      kind: 'found',
      package: { rootPath: target },
    })
  })

  it('rejects links outside the workspace boundary', async () => {
    const { root, importer } = await createProject()
    const target = await createDirectory()

    await createPackage(target)
    await linkPackage(join(root, 'apps/site'), target)

    expect(await locatePackage(specifier, importer, root)).toEqual({
      kind: 'unsupported',
    })
  })

  it('does not search beyond the supplied boundary', async () => {
    const { root, importer } = await createProject()

    await createPackage(join(root, 'node_modules', specifier.packageName))

    expect(await locatePackage(specifier, importer, join(root, 'apps/site'))).toEqual({
      kind: 'missing',
    })
  })

  it('reports missing packages', async () => {
    const { root, importer } = await createProject()

    expect(await locatePackage(specifier, importer, root)).toEqual({
      kind: 'missing',
    })
  })

  it('rejects malformed manifests', async () => {
    const { root, importer } = await createProject()
    const target = join(root, 'node_modules', specifier.packageName)

    await createPackage(target)
    await writeFile(join(target, 'package.json'), '{ invalid', 'utf8')

    expect(await locatePackage(specifier, importer, root)).toEqual({
      kind: 'unsupported',
    })
  })
})
