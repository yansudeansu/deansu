import { describe, expect, it } from 'vitest'

import { collectBlockItems } from '../src/block.js'
import { parseCssDocument } from '../src/parser.js'

function getBlock(content: string) {
  const result = parseCssDocument({
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  })

  const rule = result.stylesheet?.children.toArray()[0]

  if (rule?.type !== 'Rule') {
    throw new Error('Expected a CSS rule')
  }

  return rule.block
}

describe('collectBlockItems', () => {
  it('handles empty blocks', () => {
    expect(collectBlockItems(getBlock('.button {}'))).toEqual([])
  })

  it('groups consecutive declarations', () => {
    const block = getBlock('.button { color: red; padding: 1rem; }')

    expect(collectBlockItems(block)).toMatchObject([
      {
        kind: 'declarations',
        declarations: [
          { type: 'Declaration', property: 'color' },
          { type: 'Declaration', property: 'padding' },
        ],
      },
    ])
  })

  it('preserves declarations surrounding nested rules', () => {
    const block = getBlock('.button { color: red; &:hover { color: blue; } color: green; }')

    expect(collectBlockItems(block)).toMatchObject([
      {
        kind: 'declarations',
        declarations: [{ property: 'color', value: { type: 'Value' } }],
      },
      {
        kind: 'rule',
        node: { type: 'Rule' },
      },
      {
        kind: 'declarations',
        declarations: [{ property: 'color', value: { type: 'Value' } }],
      },
    ])
  })

  it('preserves declarations surrounding nested at-rules', () => {
    const block = getBlock(
      '.button { color: red; @media (min-width: 600px) { padding: 1rem; } color: green; }',
    )

    expect(collectBlockItems(block)).toMatchObject([
      {
        kind: 'declarations',
        declarations: [{ property: 'color' }],
      },
      {
        kind: 'at-rule',
        node: { type: 'Atrule', name: 'media' },
      },
      {
        kind: 'declarations',
        declarations: [{ property: 'color' }],
      },
    ])
  })

  it('does not create empty declaration groups between nested items', () => {
    const block = getBlock(
      '.button { &:hover { color: red; } @supports (display: grid) { display: grid; } & .icon {} }',
    )

    expect(collectBlockItems(block).map((item) => item.kind)).toEqual(['rule', 'at-rule', 'rule'])
  })

  it('preserves valid declarations after malformed declarations', () => {
    const block = getBlock('.button { color red; height: 1px; }')

    expect(collectBlockItems(block)).toMatchObject([
      {
        kind: 'declarations',
        declarations: [{ property: 'height' }],
      },
    ])
  })
})
