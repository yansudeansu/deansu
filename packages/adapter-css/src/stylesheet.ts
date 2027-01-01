import type { AnalysisDiagnostic, ClassDefinition, StyleRule } from '@deansu/contracts'
import type { Atrule, Rule, StyleSheet } from 'css-tree'

import { collectBlockItems, type CssBlockItem } from './block.js'
import { extractClassDefinitions } from './class-definition.js'
import { extendRuleContext } from './context.js'
import { isStructurallyDiscoveredCustomPropertyRegistration } from './custom-property-registration.js'
import {
  createRootRuleContext,
  isDirectlyScoped,
  normalizeInheritedDeclarations,
  normalizeStyleRule,
  type CssRuleContext,
} from './rule.js'
import type { CssSourceReader } from './source.js'

export interface CssNormalizationResult {
  readonly rules: readonly StyleRule[]
  readonly classDefinitions: readonly ClassDefinition[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function normalizeStylesheet(
  stylesheet: StyleSheet,
  source: CssSourceReader,
  includeSelectorPatterns = false,
): CssNormalizationResult {
  const rules: StyleRule[] = []
  const classDefinitions: ClassDefinition[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  function visitRule(node: Rule, context: CssRuleContext): void {
    const items = collectBlockItems(node.block)
    const first = items[0]

    const rule = normalizeStyleRule(
      node,
      source,
      context,
      first?.kind === 'declarations' ? first.declarations : [],
      includeSelectorPatterns,
    )

    if (!rule) {
      diagnostics.push({
        code: 'css-unresolved-selectors',
        severity: 'warning',
        message: 'Unable to normalize the selectors of this rule',
        source: 'css',
        location: source.read(node).location,
      })
      return
    }

    rule.selectors
      .filter((selector) => selector.specificity === undefined)
      .forEach((selector) => {
        diagnostics.push({
          code: 'css-unsupported-specificity',
          severity: 'warning',
          message: 'Unable to calculate selector specificity',
          source: 'css',
          location: selector.location,
        })
      })

    rules.push(rule)
    classDefinitions.push(...extractClassDefinitions(node.prelude, source, rule.scopes))

    const nestedContext: CssRuleContext = {
      ...context,
      nesting: [
        ...context.nesting,
        {
          selectors: rule.selectors,
          location: rule.location,
        },
      ],
    }

    visitItems(first?.kind === 'declarations' ? items.slice(1) : items, nestedContext)
  }

  function visitAtRule(node: Atrule, context: CssRuleContext): void {
    // Registration descriptors have their own normalized findings.
    // They must not become ordinary cascade declarations or invalidate
    // unrelated declarations merely because their semantics are separate.
    if (isStructurallyDiscoveredCustomPropertyRegistration(node)) {
      return
    }

    if (!node.block) {
      return
    }

    const nestedContext = extendRuleContext(node, source, context)

    if (!nestedContext) {
      diagnostics.push({
        code: 'css-unsupported-at-rule',
        severity: 'info',
        message: `At-rule @${node.name} is not analyzed`,
        source: 'css',
        location: source.read(node).location,
      })
      return
    }

    visitItems(collectBlockItems(node.block), nestedContext)
  }

  function visitItems(items: readonly CssBlockItem[], context: CssRuleContext): void {
    for (const item of items) {
      switch (item.kind) {
        case 'declarations': {
          const rule = normalizeInheritedDeclarations(item.declarations, source, context)

          if (rule) {
            rules.push(rule)
          } else {
            const scoped = isDirectlyScoped(context)

            for (const declaration of item.declarations) {
              diagnostics.push({
                code: scoped ? 'css-unsupported-scoped-declaration' : 'css-unowned-declaration',
                severity: 'warning',
                message: scoped
                  ? 'Unable to normalize a declaration directly within a CSS scope'
                  : 'Unable to normalize a declaration without an enclosing style rule',
                source: 'css',
                location: source.read(declaration).location,
              })
            }
          }

          break
        }

        case 'rule':
          visitRule(item.node, context)
          break

        case 'at-rule':
          visitAtRule(item.node, context)
          break
      }
    }
  }

  const root = createRootRuleContext()

  for (const node of stylesheet.children.toArray()) {
    switch (node.type) {
      case 'Rule':
        visitRule(node, root)
        break

      case 'Atrule':
        visitAtRule(node, root)
        break
    }
  }

  return { rules, classDefinitions, diagnostics }
}
