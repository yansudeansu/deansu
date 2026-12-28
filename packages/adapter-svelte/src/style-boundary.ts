import type {
  SelectorBoundary,
  SelectorPseudo,
  SourceLocation,
  StyleBoundaryFindings,
  StyleRule,
  StyleScope,
  StyleSelector,
} from '@deansu/contracts'

export const svelteSelectorArgumentPseudos: readonly string[] = Object.freeze(['global'])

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

function findGlobalBlock(selector: StyleSelector): SelectorPseudo | undefined {
  return selector.pseudos?.find(
    (pseudo) =>
      pseudo.kind === 'pseudo-class' &&
      pseudo.name === 'global' &&
      pseudo.argument === undefined &&
      selector.text.trim() === ':global',
  )
}

function findEnclosingGlobalBlock(rule: StyleRule): SelectorPseudo | undefined {
  for (const context of [...(rule.nesting ?? [])].reverse()) {
    const selector = context.selectors[0]

    if (context.selectors.length !== 1 || !selector) {
      continue
    }

    const pseudo = findGlobalBlock(selector)

    if (pseudo) {
      return pseudo
    }
  }

  return undefined
}

/**
 * Interprets authored Svelte global selector boundaries without
 * compiling styles or establishing runtime selector matches.
 *
 * Rule locations must already refer to their original source documents.
 * Scopes describe the surrounding stylesheet context.
 */
export function analyzeSvelteStyleBoundaries(
  rules: readonly StyleRule[],
  scopes: readonly StyleScope[],
): StyleBoundaryFindings {
  const boundaries: SelectorBoundary[] = []
  const componentScope = scopes.find((scope) => scope.kind === 'component')

  if (!componentScope) {
    return { boundaries, scopeAttributes: [] }
  }

  const owner = componentScope.owner

  for (const rule of rules) {
    if (rule.selectorOrigin === 'inherited') {
      continue
    }

    const enclosingGlobal = findEnclosingGlobalBlock(rule)

    for (const selector of rule.selectors) {
      const globalBlock = findGlobalBlock(selector)

      if (globalBlock && rule.selectors.length === 1) {
        boundaries.push({
          kind: 'global',
          framework: 'svelte',
          selectorLocation: selector.location,
          location: globalBlock.location,
          owner,
          evidence: {
            kind: 'inferred',
            reason:
              'Authored Svelte global block may extend the enclosing component styling boundary',
            locations: [owner, globalBlock.location],
          },
        })

        continue
      }

      if (enclosingGlobal) {
        boundaries.push({
          kind: 'global',
          framework: 'svelte',
          selectorLocation: selector.location,
          location: enclosingGlobal.location,
          owner,
          argumentLocation: selector.location,
          evidence: {
            kind: 'inferred',
            reason: 'Authored selector occurs within a Svelte global block',
            locations: [owner, enclosingGlobal.location, selector.location],
          },
        })

        continue
      }

      const pseudos = selector.pseudos ?? []

      for (const pseudo of pseudos) {
        if (
          pseudo.kind !== 'pseudo-class' ||
          pseudo.name !== 'global' ||
          !pseudo.argument?.text.trim() ||
          isNestedPseudo(pseudo, pseudos)
        ) {
          continue
        }

        boundaries.push({
          kind: 'global',
          framework: 'svelte',
          selectorLocation: selector.location,
          location: pseudo.location,
          owner,
          argumentLocation: pseudo.argument.location,
          evidence: {
            kind: 'inferred',
            reason:
              'Svelte global selector syntax may extend the enclosing component styling boundary',
            locations: [owner, pseudo.location, pseudo.argument.location],
          },
        })
      }
    }
  }

  return {
    boundaries,
    scopeAttributes: [],
  }
}
