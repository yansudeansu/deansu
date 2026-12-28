import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { isGitignoredFile } from '../src/gitignore.js'

const directories: string[] = []

async function createProject() {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'deansu-resource-gitignore-')))

  directories.push(root)

  await mkdir(join(root, 'packages/ui/src'), { recursive: true })
  await writeFile(join(root, 'packages/ui/src/styles.css'), '.example {}', 'utf8')

  return root
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('isGitignoredFile', () => {
  it('allows files without ignore rules', async () => {
    const root = await createProject()

    expect(await isGitignoredFile(root, join(root, 'packages/ui/src/styles.css'), [])).toBe(false)
  })

  it('respects root ignore rules', async () => {
    const root = await createProject()

    await writeFile(join(root, '.gitignore'), '*.css\n', 'utf8')

    expect(await isGitignoredFile(root, join(root, 'packages/ui/src/styles.css'), [])).toBe(true)
  })

  it('respects nested ignore rules', async () => {
    const root = await createProject()

    await writeFile(join(root, 'packages/ui/.gitignore'), '/src/*.css\n', 'utf8')

    expect(await isGitignoredFile(root, join(root, 'packages/ui/src/styles.css'), [])).toBe(true)
  })

  it('respects nested negation rules', async () => {
    const root = await createProject()

    await writeFile(join(root, '.gitignore'), '*.css\n', 'utf8')
    await writeFile(join(root, 'packages/ui/.gitignore'), '!src/styles.css\n', 'utf8')

    expect(await isGitignoredFile(root, join(root, 'packages/ui/src/styles.css'), [])).toBe(false)
  })

  it('respects ignored ancestor directories', async () => {
    const root = await createProject()

    await writeFile(join(root, '.gitignore'), 'packages/ui/\n', 'utf8')

    expect(await isGitignoredFile(root, join(root, 'packages/ui/src/styles.css'), [])).toBe(true)
  })

  it('does not inspect paths outside the ignore root', async () => {
    const root = await createProject()

    expect(await isGitignoredFile(root, join(root, '../outside.css'), [])).toBe(false)
  })
})
