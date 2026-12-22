import type { StyleRule } from '@deansu/contracts'
import type { Declaration, Rule } from 'css-tree'

import { normalizeDeclaration } from './declaration.js'
import { normalizeSelectors } from './selector.js'
import type { CssSourceReader } from './source.js'

export type CssRuleContext = Required<
  Pick<StyleRule, 'conditions' | 'scopes' | 'layers' | 'nesting'>
>

export function createRootRuleContext(): CssRuleContext {
  return {
    conditions: [],
    scopes: [{ kind: 'global' }],
    layers: [],
    nesting: [],
  }
}

export function normalizeStyleRule(
  rule: Rule,
  source: CssSourceReader,
  context: CssRuleContext,
  declarations: readonly Declaration[] = rule.block.children
    .toArray()
    .filter((node) => node.type === 'Declaration'),
): StyleRule | undefined {
  const selectors = normalizeSelectors(rule.prelude, source)

  if (selectors.length === 0) {
    return undefined
  }

  return {
    selectors,
    selectorOrigin: 'authored',
    declarations: declarations.map((declaration) => normalizeDeclaration(declaration, source)),
    ...context,
    location: source.read(rule).location,
    provenance: { kind: 'authored' },
  }
}

export function normalizeInheritedDeclarations(
  declarations: readonly Declaration[],
  source: CssSourceReader,
  context: CssRuleContext,
): StyleRule | undefined {
  const owner = context.nesting.at(-1)

  if (!owner) {
    return undefined
  }

  const normalized = declarations.map((declaration) => normalizeDeclaration(declaration, source))
  const first = normalized[0]
  const last = normalized.at(-1)

  if (!first || !last) {
    return undefined
  }

  return {
    selectors: owner.selectors,
    selectorOrigin: 'inherited',
    declarations: normalized,
    ...context,
    location: {
      uri: first.location.uri,
      range: {
        start: first.location.range.start,
        end: last.location.range.end,
      },
    },
    provenance: { kind: 'authored' },
  }
}
