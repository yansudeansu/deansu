import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import {
  resolveChildNamespace,
  resolveClassAttributeContext,
  resolveElementNamespace,
} from '../src/element-context.js'
import type { ElementNamespace } from '../src/element-context.js'
import { isEstablishedNativeElement } from '../src/native-element.js'
import { collectTemplateElements } from '../src/template.js'

function readElement(content: string) {
  const root = parse(content, { modern: true })
  const element = collectTemplateElements(root.fragment)[0]

  if (!element) {
    throw new Error('Expected a template element')
  }

  return element
}

describe('Svelte native element eligibility', () => {
  it.each([
    '<div />',
    '<span class="card" />',
    '<svg />',
    '<circle />',
    '<math />',
    '<mi />',
    '<div {...props} />',
    '<div {...props} class="card" />',
    '<div class="card" {...props} />',
    "<div {...{ class: 'card' }} />",
  ])('accepts ordinary native elements in %s', (content) => {
    expect(isEstablishedNativeElement(readElement(content))).toBe(true)
  })

  it.each([
    '<Card />',
    '<Card class="card" />',
    '<my-element />',
    '<my-element class="card" />',
    '<button is="custom-button" />',
    '<button is={name} />',
    '<button IS="custom-button" />',
    '<svelte:element this={tag} />',
    '<svelte:component this={Card} />',
    '<svelte:head><title>Example</title></svelte:head>',
    '<svelte:window />',
    '<svelte:body />',
    '<svelte:document />',
    '<slot />',
  ])('excludes uncertain or non-native elements in %s', (content) => {
    expect(isEstablishedNativeElement(readElement(content))).toBe(false)
  })
})

describe('Svelte element namespace resolution', () => {
  it.each<[string, ElementNamespace, ElementNamespace]>([
    ['<div />', 'html', 'html'],
    ['<span />', 'html', 'html'],
    ['<a />', 'html', 'html'],
    ['<title />', 'html', 'html'],
    ['<svg />', 'html', 'svg'],
    ['<circle />', 'html', 'svg'],
    ['<linearGradient />', 'html', 'svg'],
    ['<foreignObject />', 'svg', 'svg'],
    ['<g />', 'svg', 'svg'],
    ['<a />', 'svg', 'svg'],
    ['<title />', 'svg', 'svg'],
    ['<math />', 'html', 'mathml'],
    ['<mi />', 'html', 'mathml'],
    ['<mrow />', 'mathml', 'mathml'],
    ['<annotation-xml />', 'mathml', 'mathml'],
    ['<circle />', 'mathml', 'unknown'],
    ['<mi />', 'svg', 'unknown'],
    ['<div />', 'svg', 'unknown'],
    ['<div />', 'mathml', 'unknown'],
    ['<div />', 'unknown', 'unknown'],
    ['<a />', 'unknown', 'unknown'],
    ['<circle />', 'unknown', 'svg'],
    ['<mi />', 'unknown', 'mathml'],
    ['<Card />', 'html', 'unknown'],
    ['<svelte:element this={tag} />', 'html', 'unknown'],
    ['<slot />', 'html', 'unknown'],
  ])('resolves %s in %s context', (content, parent, expected) => {
    expect(resolveElementNamespace(readElement(content), parent)).toBe(expected)
  })
})

describe('Svelte child namespace propagation', () => {
  it.each<[string, ElementNamespace, ElementNamespace]>([
    ['<div />', 'html', 'html'],
    ['<svg />', 'svg', 'svg'],
    ['<g />', 'svg', 'svg'],
    ['<foreignObject />', 'svg', 'html'],
    ['<math />', 'mathml', 'mathml'],
    ['<mrow />', 'mathml', 'mathml'],
    ['<annotation-xml />', 'mathml', 'unknown'],
    ['<div />', 'unknown', 'unknown'],
    ['<Card />', 'html', 'unknown'],
    ['<svelte:element this={tag} />', 'html', 'unknown'],
    ['<slot />', 'html', 'unknown'],
  ])('propagates %s in %s context', (content, namespace, expected) => {
    expect(resolveChildNamespace(readElement(content), namespace)).toBe(expected)
  })
})

describe('Svelte class attribute context', () => {
  it.each([
    ['html', 'html'],
    ['svg', 'foreign'],
    ['mathml', 'foreign'],
    ['unknown', 'unknown'],
  ] as const)('maps %s to %s', (namespace, expected) => {
    expect(resolveClassAttributeContext(namespace)).toBe(expected)
  })
})
