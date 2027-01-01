import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { correlateBinding } from '../src/binding-correlation.js'
import { createBindingIndex } from '../src/binding-index.js'
import { classContributionEvidence } from '../src/class-contribution.js'
import { analyzeInterceptedClassExpression } from '../src/intercepted-class-expression.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function analyze(value: string, prefix: string | null, depth = 0) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content: `<div [class]="${value}"></div>`,
  }

  const source = createExternalTemplateSource(document)
  const parsed = parseAngularTemplate(source)

  expect(parsed.diagnostics).toEqual([])

  const authored = requireValue(parsed.authored)
  const transformed = requireValue(parsed.transformed)
  const elements = collectAuthoredElements(authored.rootNodes)

  expect(elements).toHaveLength(1)

  const element = requireValue(elements[0]).element

  expect(element.attrs).toHaveLength(1)

  const attribute = requireValue(element.attrs[0])
  const correlation = correlateBinding(attribute, createBindingIndex(transformed.nodes))

  if (correlation.status !== 'resolved') {
    throw new Error('Expected resolved Angular binding')
  }

  const valueSource = requireValue(createAttributeValueSource(attribute, source))

  return analyzeInterceptedClassExpression(correlation.expression.ast, valueSource, prefix, depth)
}

describe('analyzeInterceptedClassExpression', () => {
  it.each([
    ["'active'", null, ['active']],
    ["'active'", 'card', ['card', 'active']],
    ["''", null, []],
    ["''", 'card', ['card']],
    ['null', null, []],
    ['undefined', null, []],
    ['false', 'card', ['card']],
    ['true', 'card', ['card', 'true']],
    ['0', 'card', ['card']],
    ['42', 'card', ['card', '42']],
    ['false', '', []],
    ['((null))', 'card', ['card']],
    ["(('active'))", 'card', ['card', 'active']],
    ["'card-' + 'active'", null, ['card-active']],
    ["`card-${'active'}`", null, ['card-active']],
    ["true ? 'active' : unknown", 'card', ['card', 'active']],
    ["false ? unknown : 'hidden'", 'card', ['card', 'hidden']],
    ["'yes' ? 'active' : 'hidden'", null, ['active']],
    ["null ? 'active' : 'hidden'", null, ['hidden']],
    ["true && 'active'", null, ['active']],
    ["false && 'active'", 'card', ['card']],
    ["null && 'active'", null, []],
    ["'' && 'active'", null, []],
    ["'card' && 'active'", null, ['active']],
    ["false || 'active'", null, ['active']],
    ["'card' || unknown", null, ['card']],
    ["0 || 'active'", 'card', ['card', 'active']],
    ["null ?? 'active'", null, ['active']],
    ["undefined ?? 'active'", null, ['active']],
    ["false ?? 'active'", 'card', ['card']],
    ["0 ?? 'active'", 'card', ['card']],
    ["'' ?? 'active'", null, []],
    ["'card' ?? unknown", null, ['card']],
    ["((false)) || 'active'", null, ['active']],
    ["true && (null ?? 'active')", 'card', ['card', 'active']],
    ["['active']", 'card', ['card', 'active']],
    ["['active', 'selected']", 'card', ['card', 'active,selected']],
    ["['active selected']", 'card', ['card', 'active', 'selected']],
    ['[]', 'card', ['card']],
    ["[null, 'active']", 'card', ['card', ',active']],
    ["['active', undefined]", 'card', ['card', 'active,']],
    ['[true, false, 42, 0]', 'card', ['card', 'true,false,42,0']],
    ["[['active', 'selected'], 'hidden']", 'card', ['card', 'active,selected,hidden']],
    ['[[], []]', 'card', ['card', ',']],
    ["[('active')]", 'card', ['card', 'active']],
    ["[true ? 'active' : unknown]", 'card', ['card', 'active']],
    ["[enabled ? 'active' : 'active']", 'card', ['card', 'active']],
    ["[false || 'active']", 'card', ['card', 'active']],
    ["[null ?? 'active']", 'card', ['card', 'active']],
    ["['card-' + 'active']", 'card', ['card', 'card-active']],
    ["[`card-${'active'}`]", 'card', ['card', 'card-active']],
    ["(['active'])", 'card', ['card', 'active']],
    ['{}', 'card', ['card', '[object', 'Object]']],
    ['{ active: true }', 'card', ['card', '[object', 'Object]']],
    ['{ active: unknown }', 'card', ['card', '[object', 'Object]']],
    ['({ active: true })', 'card', ['card', '[object', 'Object]']],
    ['{ nested: { active: true } }', 'card', ['card', '[object', 'Object]']],
    ['{ active: false, selected: true }', 'card', ['card', '[object', 'Object]']],
    ["['active', { selected: true }]", 'card', ['card', 'active,[object', 'Object]']],
    ['[{ active: true }]', 'card', ['card', '[object', 'Object]']],
    ['true ? {} : unknown', 'card', ['card', '[object', 'Object]']],
  ] satisfies [string, string | null, string[]][])(
    'establishes membership for %s with prefix %s',
    (expression, prefix, established) => {
      const contribution = analyze(expression, prefix)

      expect(classContributionEvidence(contribution)).toEqual({
        established,
        possible: [],
        complete: true,
      })

      expect(contribution.rawKeys).toEqual({
        operations: new Map(established.map((name) => [name, ['enable']])),
        complete: true,
      })
    },
  )

  it.each([
    ['true', null],
    ['false', null],
    ['42', null],
    ['true', ''],
    ["false && 'active'", null],
    ["true || 'active'", null],
    ["false ?? 'active'", null],
    ["0 ?? 'active'", null],
    ["42 || 'active'", null],
    ['classes', null],
    ['classes', 'card'],
    ["'card-' + variant", null],
    ["['active']", null],
    ["['active']", ''],
    ['[]', null],
    ['[]', ''],
    ["['active', unknown]", 'card'],
    ["['active', { toString: unknown }]", 'card'],
    ["[enabled ? 'active' : 'hidden']", 'card'],
    ['{ active: true }', null],
    ['{ active: true }', ''],
    ['{}', null],
    ['{}', ''],
    ['{ toString: unknown }', 'card'],
    ['{ valueOf: unknown }', 'card'],
    ['{ __proto__: unknown }', 'card'],
    ["{ 'toString': unknown }", 'card'],
    ['[{ valueOf: unknown }]', 'card'],
  ] satisfies [string, string | null][])(
    'preserves uncertainty for %s with prefix %s',
    (expression, prefix) => {
      const contribution = analyze(expression, prefix)

      expect(classContributionEvidence(contribution)).toEqual({
        established: [],
        possible: [],
        complete: false,
      })

      expect(contribution.rawKeys?.complete).toBe(false)
    },
  )

  it('preserves alternative membership and shared initial classes', () => {
    const contribution = analyze("enabled ? 'active' : 'hidden'", 'card')

    expect(classContributionEvidence(contribution)).toEqual({
      established: ['card'],
      possible: ['active', 'hidden'],
      complete: true,
    })

    expect(contribution.rawKeys?.complete).toBe(true)
  })

  it('establishes membership shared by both alternatives', () => {
    expect(
      classContributionEvidence(analyze("enabled ? 'card active' : 'card hidden'", null)),
    ).toEqual({
      established: ['card'],
      possible: ['active', 'hidden'],
      complete: true,
    })
  })

  it('preserves incomplete alternative evidence', () => {
    expect(classContributionEvidence(analyze("enabled ? 'active' : unknown", null))).toEqual({
      established: [],
      possible: ['active'],
      complete: false,
    })
  })

  it.each(['&&', '||', '??'])('preserves incomplete logical alternatives for %s', (operator) => {
    const contribution = analyze(`unknown ${operator} 'active'`, null)

    expect(classContributionEvidence(contribution)).toEqual({
      established: [],
      possible: ['active'],
      complete: false,
    })

    expect(contribution.rawKeys?.complete).toBe(false)
  })

  it('uses directive whitespace normalization', () => {
    expect(classContributionEvidence(analyze("'card\\u00a0active'", null))).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('bounds recursive evaluation', () => {
    expect(analyze("'active'", null, 64).complete).toBe(false)
  })
})
