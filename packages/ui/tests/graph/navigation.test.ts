import { describe, expect, it } from 'vitest'
import type { GraphLayoutNode } from '../../src/graph/layout.js'
import { findGraphNavigationTarget, type GraphNavigationKey } from '../../src/graph/navigation.js'

function createNode(id: string, x: number, y: number, width = 100, height = 50): GraphLayoutNode {
  return {
    node: { id, label: id },
    x,
    y,
    width,
    height,
  }
}

const nodes = [
  createNode('center', 200, 200),
  createNode('left', 0, 200),
  createNode('right', 400, 200),
  createNode('above', 200, 0),
  createNode('below', 200, 400),
]

describe('findGraphNavigationTarget', () => {
  it.each([
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['ArrowUp', 'above'],
    ['ArrowDown', 'below'],
  ] as const)('navigates spatially using %s', (key, expected) => {
    expect(findGraphNavigationTarget(nodes, 'center', key)?.node.id).toBe(expected)
  })

  it('navigates to the first node using Home', () => {
    expect(findGraphNavigationTarget(nodes, 'below', 'Home')).toBe(nodes[0])
  })

  it('navigates to the last node using End', () => {
    expect(findGraphNavigationTarget(nodes, 'center', 'End')).toBe(nodes[nodes.length - 1])
  })

  it.each([
    ['left', 'ArrowLeft'],
    ['right', 'ArrowRight'],
    ['above', 'ArrowUp'],
    ['below', 'ArrowDown'],
  ] as const)('does not wrap at the %s boundary', (id, key) => {
    expect(findGraphNavigationTarget(nodes, id, key)).toBeUndefined()
  })

  it('returns no directional target for an unknown node', () => {
    expect(findGraphNavigationTarget(nodes, 'missing', 'ArrowRight')).toBeUndefined()
  })

  it.each([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End',
  ] satisfies GraphNavigationKey[])('handles an empty graph using %s', (key) => {
    expect(findGraphNavigationTarget([], 'missing', key)).toBeUndefined()
  })

  it('does not navigate to the current node', () => {
    expect(
      findGraphNavigationTarget([createNode('only', 0, 0)], 'only', 'ArrowRight'),
    ).toBeUndefined()
  })

  it('prefers the nearest aligned candidate', () => {
    const candidates = [
      createNode('origin', 0, 0),
      createNode('far', 400, 0),
      createNode('diagonal', 100, 150),
      createNode('near', 200, 0),
    ]

    expect(findGraphNavigationTarget(candidates, 'origin', 'ArrowRight')?.node.id).toBe('near')
  })

  it('supports diagonal navigation when no aligned node exists', () => {
    const candidates = [createNode('origin', 0, 0), createNode('diagonal', 200, 100)]

    expect(findGraphNavigationTarget(candidates, 'origin', 'ArrowRight')?.node.id).toBe('diagonal')
  })

  it('resolves equal distances in layout order', () => {
    const candidates = [
      createNode('origin', 0, 100),
      createNode('first', 200, 0),
      createNode('second', 200, 200),
    ]

    expect(findGraphNavigationTarget(candidates, 'origin', 'ArrowRight')?.node.id).toBe('first')
  })

  it('uses node centers rather than their top-left coordinates', () => {
    const candidates = [createNode('origin', 0, 0), createNode('wide', -20, 0, 300)]

    expect(findGraphNavigationTarget(candidates, 'origin', 'ArrowRight')?.node.id).toBe('wide')
  })

  it('ignores candidates with coincident centers', () => {
    const candidates = [createNode('origin', 0, 0), createNode('overlapping', 0, 0)]

    expect(findGraphNavigationTarget(candidates, 'origin', 'ArrowRight')).toBeUndefined()
  })

  it('navigates representative large layouts', () => {
    const candidates = Array.from({ length: 1500 }, (_, index) =>
      createNode(`node-${index}`, 0, index * 80),
    )

    expect(findGraphNavigationTarget(candidates, 'node-750', 'ArrowDown')?.node.id).toBe('node-751')

    expect(findGraphNavigationTarget(candidates, 'node-750', 'ArrowUp')?.node.id).toBe('node-749')
  })
})
