import type {
  ScopeAttributeCandidate,
  SelectorBoundary,
  SelectorPseudo,
  SourceLocation,
  StyleBoundaryFindings,
  StyleRule,
  StyleScope,
} from '@deansu/contracts'

export const vueSelectorArgumentPseudos: readonly string[] = Object.freeze([
  'deep',
  'global',
  'v-deep',
  'v-global',
  'v-slotted',
])

function containsLocation(outer: SourceLocation, inner: SourceLocation): boolean {
  return (
    outer.uri === inner.uri &&
    outer.range.start.offset <= inner.range.start.offset &&
    outer.range.end.offset >= inner.range.end.offset
  )
}

function isNestedPseudo(pseudo: SelectorPseudo, pseudos: readonly SelectorPseudo[]): boolean {
  return pseudos.some(
    (candidate) =>
      candidate !== pseudo &&
      candidate.argument !== undefined &&
      containsLocation(candidate.argument.location, pseudo.location),
  )
}

function resolveBoundaryKind(pseudo: SelectorPseudo): SelectorBoundary['kind'] | undefined {
  if (pseudo.kind === 'pseudo-class') {
    switch (pseudo.name) {
      case 'deep':
      case 'v-deep':
        return 'deep'
      case 'global':
      case 'v-global':
        return 'global'
      case 'slotted':
      case 'v-slotted':
        return 'slotted'
    }
  }

  if (pseudo.kind === 'pseudo-element') {
    switch (pseudo.name) {
      case 'v-deep':
        return 'deep'
      case 'v-global':
        return 'global'
      case 'v-slotted':
        return 'slotted'
    }
  }

  return undefined
}

function resolveScopeAttributeKind(name: string): ScopeAttributeCandidate['kind'] | undefined {
  if (/^data-v-[a-zA-Z0-9]+-s$/.test(name)) {
    return 'slot'
  }

  if (/^data-v-[a-zA-Z0-9]+$/.test(name)) {
    return 'component'
  }

  return undefined
}

/**
 * Interprets Vue-specific selector syntax without compiling styles
 * or establishing runtime selector matches.
 *
 * Rule locations must already refer to their original source documents.
 * Scopes describe the surrounding stylesheet context.
 */
export function analyzeVueStyleBoundaries(
  rules: readonly StyleRule[],
  scopes: readonly StyleScope[],
): StyleBoundaryFindings {
  const boundaries: SelectorBoundary[] = []
  const scopeAttributes: ScopeAttributeCandidate[] = []

  const componentScope = scopes.find((scope) => scope.kind === 'component')

  for (const rule of rules) {
    if (rule.selectorOrigin === 'inherited') {
      continue
    }

    for (const selector of rule.selectors) {
      const pseudos = selector.pseudos ?? []

      if (componentScope) {
        for (const pseudo of pseudos) {
          const kind = resolveBoundaryKind(pseudo)

          if (!kind || !pseudo.argument?.text.trim() || isNestedPseudo(pseudo, pseudos)) {
            continue
          }

          boundaries.push({
            kind,
            framework: 'vue',
            selectorLocation: selector.location,
            location: pseudo.location,
            owner: componentScope.owner,
            argumentLocation: pseudo.argument.location,
            evidence: {
              kind: 'inferred',
              reason: `Vue ${kind} selector syntax may extend the enclosing component styling boundary`,
              locations: [componentScope.owner, pseudo.location, pseudo.argument.location],
            },
          })
        }
      }

      for (const attribute of selector.attributes ?? []) {
        const kind = resolveScopeAttributeKind(attribute.name)

        if (!kind) {
          continue
        }

        scopeAttributes.push({
          kind,
          framework: 'vue',
          name: attribute.name,
          location: attribute.location,
          selectorLocation: selector.location,
          evidence: {
            kind: 'inferred',
            reason: 'Attribute name resembles a Vue-generated scope marker',
            locations: [attribute.location],
          },
        })
      }
    }
  }

  return {
    boundaries,
    scopeAttributes,
  }
}
