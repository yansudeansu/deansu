import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseVueDocument } from '../src/parser.js'
import { createVueSource } from '../src/source.js'
import { discoverStyles } from '../src/style-block.js'

function analyzeStyles(styles: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content: `<template><div /></template>\n${styles}`,
  }

  const { descriptor, root } = parseVueDocument(document)

  if (!descriptor || !root) {
    throw new Error('Expected a parsed Vue component')
  }

  return {
    ...discoverStyles(descriptor, root, createVueSource(document)),
    content: document.content,
    readLocation(location: SourceLocation): string {
      return document.content.slice(location.range.start.offset, location.range.end.offset)
    },
  }
}

describe('discoverStyles', () => {
  it('returns empty collections for components without styles', () => {
    const result = analyzeStyles('')

    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('discovers embedded CSS with original content locations', () => {
    const result = analyzeStyles('<style>\r\n.card { color: red; }\r\n</style>')

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.styleBlocks[0]).toMatchObject({
      languageId: 'css',
      scopes: [{ kind: 'global' }],
    })
    expect(result.styleBlocks.map(({ location }) => result.readLocation(location))).toEqual([
      '\r\n.card { color: red; }\r\n',
    ])
  })

  it.each(['css', 'scss', 'sass', 'less', 'stylus', 'custom'])(
    'preserves embedded styling language %s',
    (languageId) => {
      const result = analyzeStyles(`<style lang="${languageId}">.card {}</style>`)

      expect(result.diagnostics).toEqual([])
      expect(result.styleBlocks[0]?.languageId).toBe(languageId)
    },
  )

  it('normalizes styling language identifiers to lowercase', () => {
    const result = analyzeStyles('<style lang="SCSS">.card {}</style>')

    expect(result.styleBlocks[0]?.languageId).toBe('scss')
  })

  it('preserves multiple embedded blocks in authored order', () => {
    const result = analyzeStyles('<style>.first {}</style>\n<style lang="scss">.second {}</style>')

    expect(result.styleBlocks.map(({ languageId }) => languageId)).toEqual(['css', 'scss'])
    expect(result.styleBlocks.map(({ location }) => result.readLocation(location))).toEqual([
      '.first {}',
      '.second {}',
    ])
  })

  it('preserves empty embedded style blocks', () => {
    const result = analyzeStyles('<style></style>')

    expect(result.styleBlocks).toHaveLength(1)
    expect(result.styleBlocks.map(({ location }) => result.readLocation(location))).toEqual([''])
  })

  it('associates scoped styles with the original component', () => {
    const result = analyzeStyles('<style scoped>.card {}</style>')
    const scope = result.styleBlocks[0]?.scopes[0]

    expect(scope?.kind).toBe('component')

    if (scope?.kind !== 'component') {
      throw new Error('Expected a component scope')
    }

    expect(result.readLocation(scope.owner)).toBe(result.content)
  })

  it.each(['module', 'module="classes"'])(
    'does not invent a CSS Module identity for %s',
    (attribute) => {
      const result = analyzeStyles(`<style ${attribute}>.card {}</style>`)

      expect(result.styleBlocks[0]?.scopes).toEqual([{ kind: 'unknown' }])
    },
  )

  it('preserves component scope alongside unknown module scope', () => {
    const result = analyzeStyles('<style scoped module>.card {}</style>')

    expect(result.styleBlocks[0]?.scopes.map(({ kind }) => kind)).toEqual(['component', 'unknown'])
  })

  it.each([
    ['src="./theme.css"', './theme.css'],
    ["src='./theme.css'", './theme.css'],
    ['src=./theme.css', './theme.css'],
    ['src="./theme.css?inline"', './theme.css?inline'],
    ['src="https://example.com/theme.css"', 'https://example.com/theme.css'],
  ])('discovers unresolved external references for %s', (attribute, specifier) => {
    const result = analyzeStyles(`<style ${attribute}></style>`)

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences[0]

    expect(reference).toMatchObject({
      specifier,
      scopes: [{ kind: 'global' }],
    })
    expect(reference).not.toHaveProperty('languageId')

    if (!reference) {
      throw new Error('Expected an external stylesheet reference')
    }

    expect(result.readLocation(reference.location)).toBe(attribute)
    expect(result.readLocation(reference.specifierLocation)).toBe(specifier)
  })

  it('preserves decoded specifiers and original encoded locations', () => {
    const result = analyzeStyles('<style src="./theme.css?a=1&amp;b=2" />')
    const reference = result.externalStyleReferences[0]

    expect(result.diagnostics).toEqual([])
    expect(reference?.specifier).toBe('./theme.css?a=1&b=2')

    if (!reference) {
      throw new Error('Expected an external stylesheet reference')
    }

    expect(result.readLocation(reference.specifierLocation)).toBe('./theme.css?a=1&amp;b=2')
  })

  it('preserves explicit external styling languages and scopes', () => {
    const result = analyzeStyles('<style scoped lang="scss" src="./theme.scss" />')

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences[0]).toMatchObject({
      specifier: './theme.scss',
      languageId: 'scss',
      scopes: [{ kind: 'component' }],
    })
  })

  it('discovers mixed embedded and external styles independently', () => {
    const result = analyzeStyles(
      '<style>.first {}</style>\n' +
        '<style src="./first.css" />\n' +
        '<style lang="scss">.second {}</style>\n' +
        '<style lang="less" src="./second.less" />',
    )

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks.map(({ location }) => result.readLocation(location))).toEqual([
      '.first {}',
      '.second {}',
    ])
    expect(result.externalStyleReferences.map(({ specifier }) => specifier)).toEqual([
      './first.css',
      './second.less',
    ])
  })

  it.each(['src', 'src=""', 'src="   "'])(
    'reports invalid external stylesheet references for %s',
    (attribute) => {
      const result = analyzeStyles(`<style ${attribute}></style>`)

      expect(result.styleBlocks).toEqual([])
      expect(result.externalStyleReferences).toEqual([])
      expect(result.diagnostics).toContainEqual(
        expect.objectContaining({
          code: 'vue-style-source-unavailable',
          severity: 'warning',
          source: 'vue',
        }),
      )
    },
  )
})
