import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'
import {
  cascadeExample,
  notificationExample,
  playgroundExamples,
  themeExample,
  type PlaygroundExample,
} from '../src/playground/examples.js'
import { createPreviewDocument } from '../src/playground/preview.js'
import { updatePlaygroundFile } from '../src/playground/workspace.js'

async function analyzeExample(example: PlaygroundExample) {
  const analysis = createPlaygroundAnalysis()
  const update = await analysis.analyze(example.workspace)

  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return update.result
}

describe('Playground example workspaces', () => {
  it('organizes button styles across multiple files', () => {
    expect(cascadeExample.workspace.files.map((file) => file.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.css',
      'playground:///tokens.css',
      'playground:///global.css',
      'playground:///buttons.css',
    ])

    expect(cascadeExample.workspace.files[1]?.content).toBe(
      ["@import './tokens.css';", "@import './global.css';", "@import './buttons.css';"].join('\n'),
    )
  })

  it('separates shared alert styles from variants', () => {
    expect(notificationExample.workspace.files.map((file) => file.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.css',
      'playground:///global.css',
      'playground:///alerts.css',
      'playground:///variants.css',
    ])

    expect(notificationExample.workspace.files[1]?.content).toBe(
      ["@import './global.css';", "@import './alerts.css';", "@import './variants.css';"].join(
        '\n',
      ),
    )
  })

  it('separates theme tokens from palette styling', () => {
    expect(themeExample.workspace.files.map((file) => file.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.css',
      'playground:///tokens.css',
      'playground:///global.css',
      'playground:///palette.css',
    ])

    expect(themeExample.workspace.files[1]?.content).toBe(
      ["@import './tokens.css';", "@import './global.css';", "@import './palette.css';"].join('\n'),
    )
  })

  it.each(playgroundExamples)('provides unique file identities and URIs for $title', (example) => {
    const { files, nextFileId } = example.workspace

    expect(new Set(files.map((file) => file.id)).size).toBe(files.length)
    expect(new Set(files.map((file) => file.uri)).size).toBe(files.length)

    expect(files.filter((file) => file.languageId === 'html')).toHaveLength(1)

    expect(nextFileId).toBeGreaterThan(Math.max(...files.map((file) => file.id)))
  })

  it.each(playgroundExamples)(
    'preserves the original $title example when editing a draft',
    (example) => {
      const original = example.workspace
      const originalContent = original.files[0]?.content

      const updated = updatePlaygroundFile(original, 1, '<p>Edited</p>')

      expect(updated.files[0]?.content).toBe('<p>Edited</p>')
      expect(original.files[0]?.content).toBe(originalContent)
      expect(updated.files[1]).toBe(original.files[1])
    },
  )

  it.each(playgroundExamples)('analyzes every document in $title', async (example) => {
    const result = await analyzeExample(example)

    expect(result.documents.map(({ document }) => document.uri)).toEqual(
      example.workspace.files.map((file) => file.uri),
    )

    expect(result.documents.every(({ result }) => result.status === 'complete')).toBe(true)

    expect(result.diagnostics).toEqual([])
    expect(result.findings.styleRules.length).toBeGreaterThan(0)
  })

  it.each(playgroundExamples)('renders each stylesheet independently for $title', (example) => {
    const preview = new DOMParser().parseFromString(
      createPreviewDocument(example.workspace),
      'text/html',
    )

    const links = Array.from(preview.querySelectorAll('link[rel="stylesheet"]'))

    const stylesheets = example.workspace.files.filter(
      (file) => file.languageId === 'css' && file.uri !== 'playground:///index.css',
    )

    expect(links).toHaveLength(stylesheets.length)

    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      stylesheets.map((file) => 'data:text/css;charset=utf-8,' + encodeURIComponent(file.content)),
    )
  })

  it('discovers button tokens and their references across files', async () => {
    const result = await analyzeExample(cascadeExample)
    const { definitions, references } = result.findings.customProperties

    expect(
      definitions.some(
        (definition) =>
          definition.name === '--color-primary' &&
          definition.location.uri === 'playground:///tokens.css',
      ),
    ).toBe(true)

    expect(
      references.some(
        (reference) =>
          reference.name === '--color-primary' &&
          reference.location.uri === 'playground:///buttons.css',
      ),
    ).toBe(true)
  })

  it('discovers conflicts between alert styles and variants', async () => {
    const result = await analyzeExample(notificationExample)

    expect(
      result.findings.potentialStyleConflicts.some(
        (conflict) =>
          conflict.first.declaration.location.uri === 'playground:///alerts.css' &&
          conflict.second.declaration.location.uri === 'playground:///variants.css',
      ),
    ).toBe(true)
  })

  it('preserves the intentional custom property cycle in the theme example', async () => {
    const result = await analyzeExample(themeExample)
    const { definitions, potentialCycles } = result.findings.customProperties

    expect(potentialCycles).toHaveLength(1)

    expect(
      definitions
        .filter((definition) => definition.name.startsWith('--radius-'))
        .map((definition) => definition.location.uri),
    ).toEqual(['playground:///tokens.css', 'playground:///tokens.css'])
  })
})
