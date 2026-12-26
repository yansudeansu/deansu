import { describe, expect, it } from 'vitest'
import {
  centerGraphViewport,
  clampGraphScale,
  defaultGraphViewport,
  fitGraphViewport,
  graphToScreen,
  panGraphViewport,
  screenToGraph,
  zoomGraphViewport,
} from '../../src/graph/viewport.js'

describe('Graph viewport', () => {
  it('clamps scales to the default zoom limits', () => {
    expect(clampGraphScale(0.01)).toBe(0.1)
    expect(clampGraphScale(1)).toBe(1)
    expect(clampGraphScale(10)).toBe(4)
  })

  it('supports custom zoom limits', () => {
    const limits = { min: 0.5, max: 2 }

    expect(clampGraphScale(0.1, limits)).toBe(0.5)
    expect(clampGraphScale(1.5, limits)).toBe(1.5)
    expect(clampGraphScale(4, limits)).toBe(2)
  })

  it('converts graph coordinates to screen coordinates', () => {
    expect(graphToScreen({ x: 30, y: 40 }, { x: 100, y: -20, scale: 2 })).toEqual({ x: 160, y: 60 })
  })

  it('converts screen coordinates to graph coordinates', () => {
    expect(screenToGraph({ x: 160, y: 60 }, { x: 100, y: -20, scale: 2 })).toEqual({ x: 30, y: 40 })
  })

  it('preserves coordinates through a round-trip transformation', () => {
    const point = { x: -42.5, y: 87.25 }
    const viewport = { x: 120, y: -80, scale: 1.75 }

    const result = screenToGraph(graphToScreen(point, viewport), viewport)

    expect(result.x).toBeCloseTo(point.x)
    expect(result.y).toBeCloseTo(point.y)
  })

  it('pans using screen-space distances independently of scale', () => {
    expect(panGraphViewport({ x: 100, y: 50, scale: 2 }, { x: -30, y: 20 })).toEqual({
      x: 70,
      y: 70,
      scale: 2,
    })
  })

  it('zooms around the supplied screen-space anchor', () => {
    const anchor = { x: 100, y: 80 }

    const viewport = zoomGraphViewport(defaultGraphViewport, 2, anchor)

    expect(viewport).toEqual({
      x: -100,
      y: -80,
      scale: 2,
    })

    expect(screenToGraph(anchor, viewport)).toEqual(anchor)
  })

  it('preserves the anchor when zooming a translated viewport', () => {
    const viewport = { x: 120, y: -40, scale: 2 }
    const anchor = { x: 200, y: 150 }
    const point = screenToGraph(anchor, viewport)

    const next = zoomGraphViewport(viewport, 0.75, anchor)

    const result = graphToScreen(point, next)

    expect(result.x).toBeCloseTo(anchor.x)
    expect(result.y).toBeCloseTo(anchor.y)
  })

  it('preserves the anchor when zooming reaches a limit', () => {
    const viewport = { x: 20, y: 40, scale: 1 }
    const anchor = { x: 100, y: 120 }
    const point = screenToGraph(anchor, viewport)

    const next = zoomGraphViewport(viewport, 10, anchor)

    expect(next.scale).toBe(4)
    expect(graphToScreen(point, next)).toEqual(anchor)
  })

  it('returns the existing viewport when the scale is unchanged', () => {
    const viewport = { x: 20, y: 40, scale: 4 }

    expect(zoomGraphViewport(viewport, 10, { x: 100, y: 120 })).toBe(viewport)
  })

  it('centers a graph point without changing the current scale', () => {
    const point = { x: 100, y: 80 }
    const size = { width: 400, height: 300 }

    const viewport = centerGraphViewport({ x: 10, y: 20, scale: 2 }, point, size)

    expect(viewport).toEqual({
      x: 0,
      y: -10,
      scale: 2,
    })

    expect(graphToScreen(point, viewport)).toEqual({
      x: 200,
      y: 150,
    })
  })

  it('fits content within the available horizontal space', () => {
    expect(
      fitGraphViewport({ x: 0, y: 0, width: 800, height: 400 }, { width: 440, height: 300 }, 20),
    ).toEqual({
      x: 20,
      y: 50,
      scale: 0.5,
    })
  })

  it('fits content within the available vertical space', () => {
    expect(
      fitGraphViewport({ x: 0, y: 0, width: 400, height: 800 }, { width: 300, height: 440 }, 20),
    ).toEqual({
      x: 50,
      y: 20,
      scale: 0.5,
    })
  })

  it('fits content with non-zero bounds origins', () => {
    expect(
      fitGraphViewport(
        { x: -100, y: 50, width: 800, height: 400 },
        { width: 440, height: 300 },
        20,
      ),
    ).toEqual({
      x: 70,
      y: 25,
      scale: 0.5,
    })
  })

  it('does not enlarge small content beyond its natural scale', () => {
    expect(
      fitGraphViewport({ x: 0, y: 0, width: 100, height: 80 }, { width: 400, height: 300 }),
    ).toEqual({
      x: 150,
      y: 110,
      scale: 1,
    })
  })

  it('respects the minimum scale when content is too large to fit', () => {
    const viewport = fitGraphViewport(
      { x: 0, y: 0, width: 10000, height: 10000 },
      { width: 400, height: 300 },
    )

    expect(viewport.scale).toBe(0.1)

    expect(graphToScreen({ x: 5000, y: 5000 }, viewport)).toEqual({
      x: 200,
      y: 150,
    })
  })

  it('handles viewports smaller than the requested padding', () => {
    expect(
      fitGraphViewport({ x: 0, y: 0, width: 100, height: 100 }, { width: 20, height: 20 }),
    ).toEqual({
      x: 5,
      y: 5,
      scale: 0.1,
    })
  })

  it.each([
    { width: 0, height: 100 },
    { width: 100, height: 0 },
    { width: -100, height: 100 },
    { width: 100, height: -100 },
  ])('handles invalid content dimensions: %j', (bounds) => {
    expect(fitGraphViewport({ x: 0, y: 0, ...bounds }, { width: 400, height: 300 })).toEqual(
      defaultGraphViewport,
    )
  })

  it.each([
    { width: 0, height: 300 },
    { width: 400, height: 0 },
    { width: -400, height: 300 },
    { width: 400, height: -300 },
  ])('handles invalid viewport dimensions: %j', (size) => {
    expect(fitGraphViewport({ x: 0, y: 0, width: 100, height: 100 }, size)).toEqual(
      defaultGraphViewport,
    )
  })

  it('does not mutate the supplied viewport or coordinates', () => {
    const viewport = Object.freeze({ x: 20, y: 40, scale: 1 })
    const point = Object.freeze({ x: 100, y: 80 })

    panGraphViewport(viewport, point)
    zoomGraphViewport(viewport, 2, point)
    centerGraphViewport(viewport, point, {
      width: 400,
      height: 300,
    })

    expect(viewport).toEqual({ x: 20, y: 40, scale: 1 })
    expect(point).toEqual({ x: 100, y: 80 })
  })
})
