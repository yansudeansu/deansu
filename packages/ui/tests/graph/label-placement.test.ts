import { describe, expect, it } from 'vitest'
import { placeGraphLabels } from '../../src/graph/label-placement.js'
import type { GraphLabelCandidate } from '../../src/graph/label-placement.js'
import { intersectsGraphBounds } from '../../src/graph/visibility.js'

const candidate: GraphLabelCandidate = {
  id: 'reference',
  anchor: { x: 520, y: 172 },
  size: { width: 80, height: 20 },
}

describe('placeGraphLabels', () => {
  it('preserves an unobstructed label position', () => {
    expect(placeGraphLabels([candidate], [])).toEqual([
      {
        id: 'reference',
        position: { x: 520, y: 172 },
        bounds: {
          x: 480,
          y: 152,
          width: 80,
          height: 20,
        },
      },
    ])
  })

  it('separates labels with identical anchors', () => {
    const placements = placeGraphLabels([candidate, { ...candidate, id: 'second-reference' }], [])

    expect(placements.map((item) => item.position)).toEqual([
      { x: 520, y: 172 },
      { x: 520, y: 144 },
    ])
  })

  it('avoids node boundaries', () => {
    const obstacle = {
      x: 480,
      y: 152,
      width: 80,
      height: 20,
    }

    const placements = placeGraphLabels([candidate], [obstacle])

    expect(placements).toHaveLength(1)

    for (const placement of placements) {
      expect(intersectsGraphBounds(placement.bounds, obstacle)).toBe(false)
    }
  })

  it('separates the representative relationship collision', () => {
    const placements = placeGraphLabels(
      [
        candidate,
        { ...candidate, id: 'second-reference' },
        {
          id: 'dependency',
          anchor: { x: 496, y: 172 },
          size: { width: 80, height: 20 },
        },
      ],
      [],
    )

    expect(placements).toHaveLength(3)

    for (const [index, first] of placements.entries()) {
      for (const second of placements.slice(index + 1)) {
        expect(intersectsGraphBounds(first.bounds, second.bounds)).toBe(false)
      }
    }
  })

  it('omits labels when every candidate position is obstructed', () => {
    expect(placeGraphLabels([candidate], [{ x: 0, y: 0, width: 1000, height: 1000 }])).toEqual([])
  })

  it('produces deterministic placements', () => {
    const candidates = [candidate, { ...candidate, id: 'second-reference' }]

    expect(placeGraphLabels(candidates, [])).toEqual(placeGraphLabels(candidates, []))
  })

  it.each([
    { width: 0, height: 20 },
    { width: 80, height: 0 },
    { width: -1, height: 20 },
    { width: 80, height: Infinity },
    { width: NaN, height: 20 },
  ])('ignores invalid dimensions %j', (size) => {
    expect(placeGraphLabels([{ ...candidate, size }], [])).toEqual([])
  })

  it.each([
    { x: NaN, y: 172 },
    { x: 520, y: Infinity },
  ])('ignores invalid anchors %j', (anchor) => {
    expect(placeGraphLabels([{ ...candidate, anchor }], [])).toEqual([])
  })

  it('handles an empty candidate collection', () => {
    expect(placeGraphLabels([], [])).toEqual([])
  })
})
