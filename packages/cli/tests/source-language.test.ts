import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { discoverProject } from '../src/discovery.js'
import { getSourceLanguageId } from '../src/source-language.js'

describe('native source language detection', () => {
  it.each([
    ['styles.css', 'css'],
    ['launch.js', 'javascript'],
    ['launch.JS', 'javascript'],
    ['launch.ts', 'typescript'],
    ['launch.TS', 'typescript'],
    ['launch.jsx', 'javascriptreact'],
    ['launch.JSX', 'javascriptreact'],
    ['launch.tsx', 'typescriptreact'],
    ['launch.TSX', 'typescriptreact'],
    ['src/Card.VUE', 'vue'],
    ['styles.css/', 'css'],
    ['.css', undefined],
    ['styles.css.map', undefined],
  ])('preserves native extension detection for %s', (path, expected) => {
    expect(getSourceLanguageId(path)).toBe(expected)
  })

  it.each([
    ['launch.js', 'javascript'],
    ['launch.JS', 'javascript'],
    ['launch.ts', 'typescript'],
    ['launch.TS', 'typescript'],
    ['launch.jsx', 'javascriptreact'],
    ['launch.JSX', 'javascriptreact'],
    ['launch.tsx', 'typescriptreact'],
    ['launch.TSX', 'typescriptreact'],
  ])('discovers authored script source %s', async (name, languageId) => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-script-language-'))

    try {
      const content = 'export const value = 1'

      await writeFile(join(directory, name), content, 'utf8')
      await writeFile(join(directory, 'ignored.js.map'), '{}', 'utf8')

      const result = await discoverProject(directory)

      expect(result.diagnostics).toEqual([])
      expect(result.documents).toHaveLength(1)
      expect(result.documents[0]?.languageId).toBe(languageId)
      expect(result.documents[0]?.content).toBe(content)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('interprets backslashes according to the host filesystem', () => {
    expect(getSourceLanguageId('folder\\.css')).toBe(
      process.platform === 'win32' ? undefined : 'css',
    )
  })

  it.skipIf(process.platform === 'win32')(
    'discovers a stylesheet whose filename contains a literal backslash',
    async () => {
      const directory = await mkdtemp(join(tmpdir(), 'deansu-native-language-'))

      try {
        await writeFile(join(directory, 'folder\\.css'), '.example {}', 'utf8')

        const result = await discoverProject(directory)

        expect(result.documents).toHaveLength(1)
        expect(result.documents[0]?.languageId).toBe('css')
        expect(result.documents[0]?.content).toBe('.example {}')
      } finally {
        await rm(directory, { recursive: true, force: true })
      }
    },
  )
})
