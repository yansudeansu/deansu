import type { AnalysisDiagnostic, ClassReference } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { extractAttributeObjectClasses } from './attribute-object.js'
import { extractClassExpression, unresolvedClassExpression } from './class-expression.js'
import { extractAttributeClasses } from './class-literal.js'
import type { SvelteSource } from './source.js'
import { collectTemplateElements } from './template.js'

interface ClassReferenceResult {
  readonly classReferences: readonly ClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

const classWhitespace = /[\t\n\f\r ]/

export function extractClassReferences(
  fragment: AST.Fragment,
  source: SvelteSource,
): ClassReferenceResult {
  const references: ClassReference[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  function extractText(
    node: AST.Text,
    adjacentBefore: boolean,
    adjacentAfter: boolean,
    target: ClassReference[],
  ): void {
    const extracted = extractAttributeClasses(node.start, node.end, node.data, source)

    if (!extracted) {
      diagnostics.push({
        code: 'svelte-class-source-mismatch',
        severity: 'warning',
        message: 'Unable to map the normalized class value to its original source',
        source: 'svelte',
        location: source.location(node.start, node.end),
      })

      return
    }

    target.push(
      ...extracted.filter((_, index) => {
        if (adjacentBefore && index === 0 && !classWhitespace.test(node.data.charAt(0))) {
          return false
        }

        if (
          adjacentAfter &&
          index === extracted.length - 1 &&
          !classWhitespace.test(node.data.charAt(node.data.length - 1))
        ) {
          return false
        }

        return true
      }),
    )
  }

  function extractAttribute(attribute: AST.Attribute, target: ClassReference[]): void {
    const value = attribute.value

    if (value === true) {
      return
    }

    if (!Array.isArray(value)) {
      target.push(...extractClassExpression(value.expression, source))
      return
    }

    if (value.length === 1 && value[0]?.type === 'ExpressionTag') {
      target.push(...extractClassExpression(value[0].expression, source))
      return
    }

    for (const [index, node] of value.entries()) {
      if (node.type === 'ExpressionTag') {
        target.push(...unresolvedClassExpression(node.expression, source))
        continue
      }

      extractText(
        node,
        value[index - 1]?.type === 'ExpressionTag',
        value[index + 1]?.type === 'ExpressionTag',
        target,
      )
    }
  }

  function visitFragment(fragment: AST.Fragment): void {
    for (const element of collectTemplateElements(fragment)) {
      let attributeReferences: ClassReference[] = []

      for (const attribute of element.attributes) {
        if (attribute.type === 'ClassDirective') {
          const start = attribute.start + 'class:'.length
          const end = start + attribute.name.length
          const expression = attribute.expression

          if (
            expression.type === 'Literal' &&
            (expression.value === false ||
              expression.value === null ||
              expression.value === 0 ||
              expression.value === '')
          ) {
            continue
          }

          references.push({
            kind:
              expression.type === 'Literal' && expression.value === true ? 'static' : 'possible',
            name: attribute.name,
            location: source.location(start, end),
            component: source.component,
          })

          continue
        }

        if (attribute.type === 'Attribute' && attribute.name === 'class') {
          attributeReferences = []
          extractAttribute(attribute, attributeReferences)
          continue
        }

        if (attribute.type === 'SpreadAttribute') {
          const result = extractAttributeObjectClasses(attribute.expression, source)

          if (result.replacesClass) {
            attributeReferences = []
          } else if (result.uncertain) {
            attributeReferences = attributeReferences.map((reference): ClassReference =>
              reference.kind === 'static' ? { ...reference, kind: 'possible' } : reference,
            )
          }

          attributeReferences.push(...result.classReferences)
        }
      }

      references.push(...attributeReferences)

      visitFragment(element.fragment)
    }
  }

  visitFragment(fragment)

  return {
    classReferences: references.sort(
      (left, right) => left.location.range.start.offset - right.location.range.start.offset,
    ),
    diagnostics,
  }
}
