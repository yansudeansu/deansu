import { describe, expect, it } from 'vitest'
import { resolvePlaygroundResource } from '../src/playground/resources.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  getPlaygroundFiles,
} from '../src/playground/workspace.js'

describe('Playground resource resolution', () => {
  it.each([
    ['./card.css', 'playground:///src/Card.vue', 'playground:///src/card.css'],
    ['../styles/global.css', 'playground:///src/Card.vue', 'playground:///styles/global.css'],
    [
      './card.component.html',
      'playground:///src/card.component.ts',
      'playground:///src/card.component.html',
    ],
    ['./styles/../theme.css', 'playground:///index.html', 'playground:///theme.css'],
  ])('resolves %s from %s', (specifier, importer, expected) => {
    expect(resolvePlaygroundResource(specifier, importer)).toEqual({
      kind: 'resolved',
      uri: expected,
    })
  })

  it('resolves references to actual virtual workspace document URIs', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFolder(workspace, null, 'styles')
    workspace = addPlaygroundFile(workspace, 1, 'Card.vue')
    workspace = addPlaygroundFile(workspace, 2, 'theme.css')

    const files = getPlaygroundFiles(workspace)
    const importer = files.find((file) => file.name === 'Card.vue')
    const target = files.find((file) => file.name === 'theme.css')

    if (!importer || !target) {
      throw new Error('Expected workspace source documents')
    }

    expect(resolvePlaygroundResource('../styles/theme.css', importer.uri)).toEqual({
      kind: 'resolved',
      uri: target.uri,
    })
  })

  it('resolves resource identities without requiring existing workspace files', () => {
    expect(resolvePlaygroundResource('./missing.css', 'playground:///src/Card.vue')).toEqual({
      kind: 'resolved',
      uri: 'playground:///src/missing.css',
    })
  })

  it.each(['../tokens.css', 'tokens.css', './tokens.css'])(
    'resolves stylesheet path %s within the virtual workspace root',
    (specifier) => {
      expect(resolvePlaygroundResource(specifier, 'playground:///index.css')).toEqual({
        kind: 'resolved',
        uri: 'playground:///tokens.css',
      })
    },
  )

  it.each([
    'https://example.com/theme.css',
    'file:///project/theme.css',
    '//example.com/theme.css',
    'data:text/css,body{}',
    '/tokens.css',
  ])('rejects external resource reference %s', (specifier) => {
    expect(resolvePlaygroundResource(specifier, 'playground:///src/Card.vue')).toEqual({
      kind: 'unsupported',
    })
  })

  it.each([
    'file:///project/Card.vue',
    'https://example.com/Card.vue',
    'playground://other/src/Card.vue',
  ])('rejects importer outside the playground namespace: %s', (importer) => {
    expect(resolvePlaygroundResource('./theme.css', importer)).toEqual({
      kind: 'unsupported',
    })
  })

  it('returns unsupported instead of throwing for a malformed importer URL', () => {
    expect(resolvePlaygroundResource('./theme.css', 'https://[')).toEqual({ kind: 'unsupported' })
  })
})
