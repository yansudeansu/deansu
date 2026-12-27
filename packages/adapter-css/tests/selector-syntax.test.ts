import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseCssDocument } from '../src/parser.js'
import { normalizeSelectors } from '../src/selector.js'
import { createCssSourceReader } from '../src/source.js'

function analyzeSelector(content: string) {
  const document: SourceDocument = {
    uri: 'file:///styles.css',
    languageId: 'css',
    content: `${content} { color: red; }`,
  }

  const rule = parseCssDocument(document).stylesheet?.children.toArray()[0]

  if (rule?.type !== 'Rule') {
    throw new Error('Expected a CSS rule')
  }

  const selector = normalizeSelectors(rule.prelude, createCssSourceReader(document))[0]

  if (!selector) {
    throw new Error('Expected a normalized selector')
  }

  return selector
}

function readLocation(content: string, location: SourceLocation): string {
  return content.slice(location.range.start.offset, location.range.end.offset)
}

describe('selector syntax', () => {
  it('preserves empty syntax collections for ordinary selectors', () => {
    const selector = analyzeSelector('.card > button')

    expect(selector.pseudos).toEqual([])
    expect(selector.attributes).toEqual([])
  })

  it('preserves empty combinator collections', () => {
    expect(analyzeSelector('.card').combinators).toEqual([])
  })

  it.each([
    ['.parent > .child', ['>']],
    ['.parent + .child', ['+']],
    ['.parent ~ .child', ['~']],
    ['.parent /deep/ .child', ['/deep/']],
    ['.parent >>> .child', ['>', '>', '>']],
    ['.parent > > > .child', ['>', '>', '>']],
    [':is(.parent > .child)', ['>']],
  ] as const)('preserves combinator syntax from %s', (content, names) => {
    const selector = analyzeSelector(content)

    expect(selector.combinators?.map(({ name }) => name)).toEqual(names)
    expect(selector.combinators?.map(({ location }) => readLocation(content, location))).toEqual(
      names,
    )
  })

  it('omits implicit descendant combinators without source locations', () => {
    expect(analyzeSelector('.parent .child').combinators).toEqual([])
    expect(analyzeSelector('.parent\n  .child').combinators).toEqual([])
  })

  it('does not interpret combinator-like attribute values as combinators', () => {
    expect(analyzeSelector('[data-value=">>> /deep/"]').combinators).toEqual([])
  })

  it('does not interpret raw pseudo arguments as combinators', () => {
    expect(analyzeSelector(':custom(.parent >>> .child)').combinators).toEqual([])
  })

  it('preserves empty functional pseudo arguments', () => {
    const content = ':host()'
    const selector = analyzeSelector(content)
    const argument = selector.pseudos?.[0]?.argument

    expect(argument?.text).toBe('')
    expect(argument?.location.range.start.offset).toBe(6)
    expect(argument?.location.range.end.offset).toBe(6)
  })

  it.each([
    [':hover', 'pseudo-class', 'hover'],
    ['::before', 'pseudo-element', 'before'],
    [':HOVER', 'pseudo-class', 'hover'],
    [String.raw`:\68 over`, 'pseudo-class', 'hover'],
  ])('extracts non-functional pseudo syntax from %s', (content, kind, name) => {
    const selector = analyzeSelector(content)

    expect(selector.pseudos).toHaveLength(1)
    expect(selector.pseudos?.[0]).toMatchObject({ kind, name })
    expect(selector.pseudos?.[0]).not.toHaveProperty('argument')

    const pseudo = selector.pseudos?.[0]

    if (!pseudo) {
      throw new Error('Expected pseudo-selector')
    }

    expect(readLocation(content, pseudo.location)).toBe(content)
  })

  it.each([
    [':deep(.label)', 'pseudo-class', 'deep', '.label'],
    [':global(.theme)', 'pseudo-class', 'global', '.theme'],
    [':slotted(.item)', 'pseudo-class', 'slotted', '.item'],
    ['::v-deep(.label)', 'pseudo-element', 'v-deep', '.label'],
    ['::slotted(.item)', 'pseudo-element', 'slotted', '.item'],
    [':is(.card, .link)', 'pseudo-class', 'is', '.card, .link'],
    [':deep(.label > .icon)', 'pseudo-class', 'deep', '.label > .icon'],
    [':deep(.label, .icon)', 'pseudo-class', 'deep', '.label, .icon'],
    [':deep( .label )', 'pseudo-class', 'deep', ' .label '],
    [String.raw`:\64 eep(.label)`, 'pseudo-class', 'deep', '.label'],
    [String.raw`:custom\((.label)`, 'pseudo-class', 'custom(', '.label'],
  ])('preserves functional pseudo syntax from %s', (content, kind, name, argument) => {
    const selector = analyzeSelector(content)
    const pseudo = selector.pseudos?.[0]

    expect(selector.pseudos).toHaveLength(1)
    expect(pseudo).toMatchObject({
      kind,
      name,
      argument: { text: argument },
    })

    if (!pseudo?.argument) {
      throw new Error('Expected pseudo-selector argument')
    }

    expect(readLocation(content, pseudo.location)).toBe(content)
    expect(readLocation(content, pseudo.argument.location)).toBe(argument)
  })

  it('preserves nested structured pseudo-selectors in source order', () => {
    const content = ':is(.card:hover, .link:not(.disabled))::before'
    const selector = analyzeSelector(content)

    expect(selector.pseudos?.map(({ name }) => name)).toEqual(['is', 'hover', 'not', 'before'])

    expect(selector.pseudos?.map(({ location }) => readLocation(content, location))).toEqual([
      ':is(.card:hover, .link:not(.disabled))',
      ':hover',
      ':not(.disabled)',
      '::before',
    ])
  })

  it('preserves pseudo-selectors following functional arguments', () => {
    const selector = analyzeSelector('.card :deep(.label):hover')

    expect(selector.pseudos?.map(({ name }) => name)).toEqual(['deep', 'hover'])
  })

  it('preserves multiline argument text and UTF-16 source locations', () => {
    const content = '/* 🎨 */\r\n.card :deep(\r\n  .label\r\n)'
    const selector = analyzeSelector(content)
    const argument = selector.pseudos?.[0]?.argument

    expect(argument).toEqual({
      text: '\r\n  .label\r\n',
      location: {
        uri: 'file:///styles.css',
        range: {
          start: { line: 1, column: 12, offset: 22 },
          end: { line: 3, column: 0, offset: 34 },
        },
      },
    })
  })

  it.each([
    ['[data-v-example]', 'data-v-example', null, null, null],
    ['[data-v-example-s]', 'data-v-example-s', null, null, null],
    ['[type="button"]', 'type', '=', '"button"', null],
    ['[class~=card]', 'class', '~=', 'card', null],
    ['[data-name^="Card" i]', 'data-name', '^=', '"Card"', 'i'],
    ['[data-name$="Card" s]', 'data-name', '$=', '"Card"', 's'],
    [String.raw`[data-\76-example]`, 'data-v-example', null, null, null],
  ])('preserves attribute selector syntax from %s', (content, name, matcher, value, flags) => {
    const selector = analyzeSelector(content)
    const attribute = selector.attributes?.[0]

    expect(selector.attributes).toHaveLength(1)
    expect(attribute).toMatchObject({
      name,
      matcher,
      value,
      flags,
    })

    if (!attribute) {
      throw new Error('Expected attribute selector')
    }

    expect(readLocation(content, attribute.location)).toBe(content)
  })

  it('extracts attributes inside structured selector arguments', () => {
    const selector = analyzeSelector(':is([disabled], [hidden])')

    expect(selector.attributes?.map(({ name }) => name)).toEqual(['disabled', 'hidden'])
  })

  it('does not interpret arbitrary raw arguments as selector syntax', () => {
    const selector = analyzeSelector(':custom(.card[hidden]:hover)')

    expect(selector.pseudos?.map(({ name }) => name)).toEqual(['custom'])
    expect(selector.attributes).toEqual([])
  })
})
