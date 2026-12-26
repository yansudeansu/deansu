import { describe, expect, it } from 'vitest'
import type { GraphBounds } from '../../src/graph/viewport.js'
import {
  expandGraphBounds,
  getGraphVisibleBounds,
  intersectsGraphBounds,
} from '../../src/graph/visibility.js'

describe('getGraphVisibleBounds', () => {
  const viewport = { x: 0, y: 0, scale: 1 }
  const size = { width: 640, height: 480 }

  it('returns the visible bounds at the default viewport', () => {
    expect(getGraphVisibleBounds(viewport, size)).toEqual({
      x: 0,
      y: 0,
      width: 640,
      height: 480,
    })
  })

  it('accounts for viewport translation', () => {
    expect(getGraphVisibleBounds({ x: -100, y: 50, scale: 1 }, size)).toEqual({
      x: 100,
      y: -50,
      width: 640,
      height: 480,
    })
  })

  it('accounts for magnification', () => {
    expect(getGraphVisibleBounds({ x: 0, y: 0, scale: 2 }, size)).toEqual({
      x: 0,
      y: 0,
      width: 320,
      height: 240,
    })
  })

  it('accounts for reduced magnification', () => {
    expect(getGraphVisibleBounds({ x: 0, y: 0, scale: 0.5 }, size)).toEqual({
      x: 0,
      y: 0,
      width: 1280,
      height: 960,
    })
  })

  it('combines translation and magnification', () => {
    expect(getGraphVisibleBounds({ x: -100, y: 50, scale: 2 }, size)).toEqual({
      x: 50,
      y: -25,
      width: 320,
      height: 240,
    })
  })

  it('includes overscan around the viewport', () => {
    expect(getGraphVisibleBounds(viewport, size, 64)).toEqual({
      x: -64,
      y: -64,
      width: 768,
      height: 608,
    })
  })

  it('interprets overscan in screen-space units', () => {
    expect(getGraphVisibleBounds({ x: 0, y: 0, scale: 2 }, size, 64)).toEqual({
      x: -32,
      y: -32,
      width: 384,
      height: 304,
    })
  })

  it('clamps negative overscan to zero', () => {
    expect(getGraphVisibleBounds(viewport, size, -64)).toEqual(
      getGraphVisibleBounds(viewport, size),
    )
  })

  it.each([
    { width: 0, height: 480 },
    { width: 640, height: 0 },
    { width: -1, height: 480 },
    { width: 640, height: -1 },
    { width: Infinity, height: 480 },
    { width: 640, height: NaN },
  ])('rejects invalid canvas dimensions: %j', (dimensions) => {
    expect(getGraphVisibleBounds(viewport, dimensions)).toBeUndefined()
  })

  it.each([0, -1, Infinity, NaN])('rejects invalid magnification: %s', (scale) => {
    expect(getGraphVisibleBounds({ ...viewport, scale }, size)).toBeUndefined()
  })

  it.each([
    { x: Infinity, y: 0, scale: 1 },
    { x: 0, y: NaN, scale: 1 },
  ])('rejects invalid viewport translation: %j', (value) => {
    expect(getGraphVisibleBounds(value, size)).toBeUndefined()
  })

  it.each([Infinity, NaN])('rejects invalid overscan: %s', (overscan) => {
    expect(getGraphVisibleBounds(viewport, size, overscan)).toBeUndefined()
  })

  it('does not mutate the viewport or canvas dimensions', () => {
    const frozenViewport = Object.freeze({ ...viewport })
    const frozenSize = Object.freeze({ ...size })

    getGraphVisibleBounds(frozenViewport, frozenSize, 64)

    expect(frozenViewport).toEqual(viewport)
    expect(frozenSize).toEqual(size)
  })
})

describe('expandGraphBounds', () => {
  const bounds = { x: 10, y: 20, width: 100, height: 50 }

  it('expands bounds equally in every direction', () => {
    expect(expandGraphBounds(bounds, 12)).toEqual({
      x: -2,
      y: 8,
      width: 124,
      height: 74,
    })
  })

  it('preserves bounds with zero padding', () => {
    expect(expandGraphBounds(bounds, 0)).toEqual(bounds)
  })

  it('clamps negative padding to zero', () => {
    expect(expandGraphBounds(bounds, -12)).toEqual(bounds)
  })

  it('expands zero-height edge bounds', () => {
    expect(expandGraphBounds({ x: 10, y: 20, width: 100, height: 0 }, 4)).toEqual({
      x: 6,
      y: 16,
      width: 108,
      height: 8,
    })
  })

  it('does not mutate the supplied bounds', () => {
    const frozen = Object.freeze({ ...bounds })

    expandGraphBounds(frozen, 12)

    expect(frozen).toEqual(bounds)
  })
})

describe('intersectsGraphBounds', () => {
  const visible: GraphBounds = {
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  }

  it('includes identical bounds', () => {
    expect(intersectsGraphBounds(visible, visible)).toBe(true)
  })

  it('includes completely contained bounds', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: 20,
        y: 20,
        width: 40,
        height: 40,
      }),
    ).toBe(true)
  })

  it('includes bounds containing the viewport', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: -100,
        y: -100,
        width: 300,
        height: 300,
      }),
    ).toBe(true)
  })

  it.each([
    { x: -20, y: 20, width: 40, height: 40 },
    { x: 80, y: 20, width: 40, height: 40 },
    { x: 20, y: -20, width: 40, height: 40 },
    { x: 20, y: 80, width: 40, height: 40 },
  ])('includes partially visible bounds: %j', (bounds) => {
    expect(intersectsGraphBounds(visible, bounds)).toBe(true)
  })

  it.each([
    { x: -50, y: 20, width: 40, height: 40 },
    { x: 110, y: 20, width: 40, height: 40 },
    { x: 20, y: -50, width: 40, height: 40 },
    { x: 20, y: 110, width: 40, height: 40 },
  ])('excludes completely offscreen bounds: %j', (bounds) => {
    expect(intersectsGraphBounds(visible, bounds)).toBe(false)
  })

  it.each([
    { x: -40, y: 20, width: 40, height: 40 },
    { x: 100, y: 20, width: 40, height: 40 },
    { x: 20, y: -40, width: 40, height: 40 },
    { x: 20, y: 100, width: 40, height: 40 },
  ])('includes bounds touching a viewport boundary: %j', (bounds) => {
    expect(intersectsGraphBounds(visible, bounds)).toBe(true)
  })

  it('includes bounds touching a viewport corner', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: 100,
        y: 100,
        width: 40,
        height: 40,
      }),
    ).toBe(true)
  })

  it('includes horizontal edges crossing the viewport', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: -100,
        y: 50,
        width: 300,
        height: 0,
      }),
    ).toBe(true)
  })

  it('includes vertical edges crossing the viewport', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: 50,
        y: -100,
        width: 0,
        height: 300,
      }),
    ).toBe(true)
  })

  it('includes a point inside the viewport', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: 50,
        y: 50,
        width: 0,
        height: 0,
      }),
    ).toBe(true)
  })

  it('excludes a point outside the viewport', () => {
    expect(
      intersectsGraphBounds(visible, {
        x: 150,
        y: 150,
        width: 0,
        height: 0,
      }),
    ).toBe(false)
  })

  it('is independent of argument order', () => {
    const bounds = {
      x: -20,
      y: 50,
      width: 40,
      height: 40,
    }

    expect(intersectsGraphBounds(visible, bounds)).toBe(intersectsGraphBounds(bounds, visible))
  })
})
