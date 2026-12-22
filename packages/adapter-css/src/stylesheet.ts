import type { AnalysisDiagnostic, StyleRule } from '@deansu/contracts'
import type { Atrule, Rule, StyleSheet } from 'css-tree'

import { collectBlockItems, type CssBlockItem } from './block.js'
import { extendRuleContext } from './context.js'
import {
  createRootRuleContext,
  normalizeInheritedDeclarations,
  normalizeStyleRule,
  type CssRuleContext,
} from './rule.js'
import type { CssSourceReader } from './source.js'

export interface CssNormalizationResult {
  readonly rules: readonly StyleRule[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function normalizeStylesheet(
  stylesheet: StyleSheet,
  source: CssSourceReader,
): CssNormalizationResult {
  const rules: StyleRule[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  function visitRule(node: Rule, context: CssRuleContext): void {
    const items = collectBlockItems(node.block)
    const first = items[0]

    const rule = normalizeStyleRule(
      node,
      source,
      context,
      first?.kind === 'declarations' ? first.declarations : [],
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

    rules.push(rule)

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
            for (const declaration of item.declarations) {
              diagnostics.push({
                code: 'css-unowned-declaration',
                severity: 'warning',
                message: 'Unable to normalize a declaration without an enclosing style rule',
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

  return { rules, diagnostics }
}
