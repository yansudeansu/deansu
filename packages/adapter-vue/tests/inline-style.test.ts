import { describe, expect, it } from 'vitest'
import { vueAdapter } from '../src/adapter.js'

async function analyze(template: string) {
  const result = await vueAdapter.analyze({
    uri: 'file:///Card.vue',
    languageId: 'vue',
    content: `<template>${template}</template>`,
  })

  expect(result.status).not.toBe('failed')
  return result.inlineStyles
}

describe('Vue inline styling evidence', () => {
  it('preserves authored static style content', async () => {
    const [style] = (await analyze('<div style="color: &#114;ed" />')) ?? []

    expect(style?.content?.mappedContent?.value).toBe('color: red')
    expect(style?.entries).toEqual([])
  })

  it('normalizes supported camel-cased properties without adding numeric units', async () => {
    const [style] =
      (await analyze(`<div :style="{ marginTop: '8px', opacity: 0.5, width: 120 }" />`)) ?? []

    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [
        { property: 'margin-top', value: '8px' },
        { property: 'opacity', value: '0.5' },
        { property: 'width', value: '120' },
      ],
    })
  })

  it('preserves authored duplicate entries independently of effective writes', async () => {
    const [style] =
      (await analyze(`<div :style="{ color: 'red', width: '8px', color: 'blue' }" />`)) ?? []

    expect(style?.entries).toHaveLength(3)
    expect(style?.declarationInputs?.declarations).toMatchObject([
      { property: 'color', value: 'blue' },
      { property: 'width', value: '8px' },
    ])
  })

  it('preserves uncertainty introduced by object spreads', async () => {
    const [style] = (await analyze(`<div :style="{ color: 'red', ...styles }" />`)) ?? []

    expect(style?.declarationInputs?.complete).toBe(false)
    expect(style?.declarationInputs?.declarations).toHaveLength(1)
  })

  it('merges supported arrays of style objects', async () => {
    const [style] =
      (await analyze(`<div :style="[{ color: 'red' }, { color: 'blue', width: '8px' }]" />`)) ?? []

    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [
        { property: 'color', value: 'blue' },
        { property: 'width', value: '8px' },
      ],
    })
  })

  it('retains unresolved array contributions', async () => {
    const [style] = (await analyze(`<div :style="[{ color: 'red' }, styles]" />`)) ?? []

    expect(style?.declarationInputs?.complete).toBe(false)
  })

  it('recognizes style entries in supported object-form bindings', async () => {
    const [style] = (await analyze(`<div v-bind="{ style: { color: 'red' } }" />`)) ?? []

    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [{ property: 'color', value: 'red' }],
    })
  })

  it('does not invent styling for a known unrelated object-form binding', async () => {
    expect(await analyze(`<div v-bind="{ title: 'Card' }" />`)).toEqual([])
  })

  it('preserves complete static styling alongside unrelated object-form bindings', async () => {
    const styles = await analyze(`<div style="color: red" v-bind="{ title: 'Card' }" />`)

    expect(styles).toHaveLength(1)
    expect(styles?.[0]?.entries).toEqual([])
    expect(styles?.[0]?.content).toBeDefined()
  })

  it('preserves complete bound styling alongside unrelated object-form bindings', async () => {
    const styles = await analyze(`<div :style="{ color: 'red' }" v-bind="{ title: 'Card' }" />`)

    expect(styles).toHaveLength(1)
    expect(styles?.[0]?.declarationInputs?.complete).toBe(true)
    expect(styles?.[0]?.declarationInputs?.declarations).toMatchObject([
      { property: 'color', value: 'red' },
    ])
  })

  it('preserves competing styling uncertainty from unknown object-form bindings', async () => {
    const styles = await analyze(`<div :style="{ color: 'red' }" v-bind="attributes" />`)

    expect(styles).toHaveLength(2)
    expect(styles?.[0]?.declarationInputs?.complete).toBe(false)
    expect(styles?.[1]?.entries[0]?.kind).toBe('unresolved')
  })

  it('preserves unknown object-form bindings', async () => {
    const [style] = (await analyze('<div v-bind="attributes" />')) ?? []

    expect(style?.entries[0]?.kind).toBe('unresolved')
  })

  it('preserves possible v-show styling contributions', async () => {
    const [style] = (await analyze('<div v-show="visible" />')) ?? []

    expect(style?.entries[0]?.kind).toBe('unresolved')
  })

  it('does not assume component style prop fallthrough', async () => {
    const [style] = (await analyze('<Card :style="{}" />')) ?? []

    expect(style?.entries[0]?.kind).toBe('unresolved')
    expect(style?.declarationInputs).toBeUndefined()
  })

  it('retains independent element attachments', async () => {
    const styles = await analyze('<p style="color: red" /><p style="color: blue" />')

    expect(styles).toHaveLength(2)
    expect(styles?.[0]?.element).not.toEqual(styles?.[1]?.element)
  })
})
