import { describe, expect, it } from 'vitest'
import { vueAdapter } from '../src/index.js'

function analyze(content: string) {
  return vueAdapter.analyze({
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  })
}

describe('Vue component references', () => {
  it.each(['StatusCard', 'status-card', 'StatusBadge', 'status-badge', 'Form.Input'])(
    'discovers potential component references for %s',
    async (name) => {
      const markup = `<${name} class="card" />`
      const content = `<template>${markup}</template>`
      const result = await analyze(content)
      const owner = result.componentDeclarations?.[0]?.location
      const reference = result.componentReferences?.[0]

      expect(result.status).toBe('complete')
      expect(result.componentReferences).toHaveLength(1)
      expect(reference).toMatchObject({
        name,
        component: owner,
        evidence: {
          kind: 'source',
          locations: [reference?.nameLocation],
        },
      })

      expect(
        content.slice(
          reference?.nameLocation.range.start.offset,
          reference?.nameLocation.range.end.offset,
        ),
      ).toBe(name)

      expect(
        content.slice(reference?.location.range.start.offset, reference?.location.range.end.offset),
      ).toBe(markup)

      expect(result.classReferences[0]?.component).toEqual(owner)
    },
  )

  it('preserves nested component references in authored order', async () => {
    const result = await analyze(
      '<template><StatusCard><div><status-badge /></div></StatusCard></template>',
    )

    expect(result.componentReferences?.map(({ name }) => name)).toEqual([
      'StatusCard',
      'status-badge',
    ])
  })

  it('preserves distinct locations for repeated component references', async () => {
    const result = await analyze('<template><StatusCard /><StatusCard /></template>')

    expect(result.componentReferences).toHaveLength(2)
    expect(result.componentReferences?.[0]?.nameLocation).not.toEqual(
      result.componentReferences?.[1]?.nameLocation,
    )
  })

  it.each([
    '<div><span /></div>',
    '<svg><path /></svg>',
    '<math><mi>x</mi></math>',
    '<slot />',
    '<template v-if="visible"><div /></template>',
    '<component :is="current" />',
    '<Transition><div /></Transition>',
    '<transition-group><div /></transition-group>',
    '<TransitionGroup><div /></TransitionGroup>',
    '<KeepAlive><div /></KeepAlive>',
    '<keep-alive><div /></keep-alive>',
    '<Teleport to="body"><div /></Teleport>',
    '<Suspense><div /></Suspense>',
    '<BaseTransition><div /></BaseTransition>',
    '<div v-pre><StatusCard /></div>',
  ])('does not misrepresent special or native markup for %s', async (markup) => {
    const result = await analyze(`<template>${markup}</template>`)

    expect(result.componentReferences).toEqual([])
  })

  it('discovers components nested within Vue built-ins', async () => {
    const result = await analyze('<template><Transition><StatusCard /></Transition></template>')

    expect(result.componentReferences?.map(({ name }) => name)).toEqual(['StatusCard'])
  })

  it('ignores component-like text, comments and scripts', async () => {
    const result = await analyze(
      '<template><!-- <HiddenCard /> --><div /></template>' +
        '<script setup>const markup = "<ScriptCard />"</script>',
    )

    expect(result.componentReferences).toEqual([])
  })

  it('does not discover components from external template declarations', async () => {
    const result = await analyze('<template src="./card.html" />')

    expect(result.componentReferences).toEqual([])
  })

  it('supports components without templates', async () => {
    const result = await analyze('<script setup>const value = true</script>')

    expect(result.componentReferences).toEqual([])
  })
})
