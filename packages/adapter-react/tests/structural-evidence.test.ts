import { parse } from '@babel/parser'
import { traverse } from '@babel/types'
import type { MarkupElement } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveStructuralEvidence } from '../src/structural-evidence.js'

function analyze(markup: string) {
  const ast = parse(markup, {
    sourceType: 'module',
    plugins: ['jsx'],
  })

  const evidence = new Map<string, ReturnType<typeof resolveStructuralEvidence>>()

  traverse(ast, {
    enter(node, ancestors) {
      if (node.type !== 'JSXElement' || node.openingElement.name.type !== 'JSXIdentifier') {
        return
      }

      const name = node.openingElement.name.name

      const element: MarkupElement = {
        origin: 'implicit',
        structure: 'template',
        identity: /^[a-z]/.test(name) ? 'native' : 'component',
        tagName: name,
        attributes: [],
        children: [],
      }

      evidence.set(name, resolveStructuralEvidence(node, element, ancestors))
    },
  })

  return evidence
}

describe('React structural evidence', () => {
  it('preserves direct native parent relationships', () => {
    const evidence = analyze('<section><div /></section>')

    expect(evidence.get('div')?.parent).toBe('established')
    expect(evidence.get('section')?.children).toBe('established')
  })

  it('preserves parent relationships through JSX fragments', () => {
    const evidence = analyze('<section><><div /></></section>')

    expect(evidence.get('div')?.parent).toBe('established')
  })

  it('does not establish an external parent for root JSX', () => {
    expect(analyze('<div />').get('div')?.parent).toBe('unknown')
  })

  it('preserves uncertainty across component boundaries', () => {
    const evidence = analyze('<Card><div /></Card>')

    expect(evidence.get('div')?.parent).toBe('unknown')
    expect(evidence.get('div')?.presence).toBe('unknown')
    expect(evidence.get('Card')?.children).toBe('unknown')
  })

  it.each([
    '<section>{active && <div />}</section>',
    '<section>{active ? <div /> : null}</section>',
    '<section>{items.map(() => <div />)}</section>',
    '<section>{content}</section>',
    '<section {...props} />',
    '<section children={content} />',
    '<section dangerouslySetInnerHTML={content} />',
    '<section><Card /></section>',
  ])('preserves incomplete child sequences for %s', (markup) => {
    expect(analyze(markup).get('section')?.children).toBe('unknown')
  })

  it('does not infer callback multiplicity', () => {
    const evidence = analyze('<section>{items.map(() => <div />)}</section>')

    expect(evidence.get('div')?.multiplicity).toBe('unknown')
    expect(evidence.get('div')?.presence).toBe('unknown')
  })

  it('does not infer presence from constructing JSX', () => {
    const evidence = analyze('const content = <div />')

    expect(evidence.get('div')?.presence).toBe('unknown')
  })

  it('does not establish a rendered parent through a conditional', () => {
    const evidence = analyze('<section>{active && <div />}</section>')

    expect(evidence.get('div')?.parent).toBe('unknown')
  })
})
