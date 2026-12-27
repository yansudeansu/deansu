import type {
  SelectorBoundary,
  SelectorCombinator,
  SelectorPseudo,
  SourceLocation,
  StyleBoundaryFindings,
  StyleRule,
  StyleScope,
} from '@deansu/contracts'

function containsLocation(outer: SourceLocation, inner: SourceLocation): boolean {
  return (
    outer.uri === inner.uri &&
    outer.range.start.offset <= inner.range.start.offset &&
    outer.range.end.offset >= inner.range.end.offset
  )
}

function isNestedSyntax(location: SourceLocation, pseudos: readonly SelectorPseudo[]): boolean {
  return pseudos.some(
    (pseudo) =>
      pseudo.argument !== undefined && containsLocation(pseudo.argument.location, location),
  )
}

function resolveBoundaryKind(
  pseudo: SelectorPseudo,
  emulated: boolean,
): SelectorBoundary['kind'] | undefined {
  if (pseudo.kind === 'pseudo-class') {
    if (pseudo.name === 'host' && (pseudo.argument === undefined || pseudo.argument.text.trim())) {
      return 'host'
    }

    if (pseudo.name === 'host-context' && pseudo.argument?.text.trim()) {
      return 'host-context'
    }
  }

  if (
    emulated &&
    pseudo.kind === 'pseudo-element' &&
    pseudo.name === 'ng-deep' &&
    pseudo.argument === undefined
  ) {
    return 'deep'
  }

  return undefined
}

function areAdjacent(first: SelectorCombinator, second: SelectorCombinator): boolean {
  return (
    first.location.uri === second.location.uri &&
    first.location.range.end.offset === second.location.range.start.offset
  )
}

function findDeepCombinators(combinators: readonly SelectorCombinator[]): SourceLocation[] {
  const locations: SourceLocation[] = []
  let run: SelectorCombinator[] = []

  function flushRun(): void {
    const first = run[0]
    const last = run[2]

    if (run.length === 3 && first && last) {
      locations.push({
        uri: first.location.uri,
        range: {
          start: first.location.range.start,
          end: last.location.range.end,
        },
      })
    }

    run = []
  }

  for (const combinator of combinators) {
    if (combinator.name !== '>') {
      flushRun()

      if (combinator.name === '/deep/') {
        locations.push(combinator.location)
      }

      continue
    }

    const previous = run.at(-1)

    if (previous && !areAdjacent(previous, combinator)) {
      flushRun()
    }

    run.push(combinator)
  }

  flushRun()

  return locations
}

/**
 * Interprets Angular-specific selector syntax without compiling styles
 * or establishing runtime selector matches.
 *
 * Rule locations must already refer to their original source documents.
 * Scopes describe the surrounding stylesheet context.
 */
export function analyzeAngularStyleBoundaries(
  rules: readonly StyleRule[],
  scopes: readonly StyleScope[],
): StyleBoundaryFindings {
  const boundaries: SelectorBoundary[] = []

  const scope = scopes.find(
    (candidate) => candidate.kind === 'component' || candidate.kind === 'shadow-root',
  )

  if (!scope?.owner) {
    return { boundaries, scopeAttributes: [] }
  }

  const owner = scope.owner
  const emulated = scope.kind === 'component'

  for (const rule of rules) {
    if (rule.selectorOrigin === 'inherited') {
      continue
    }

    for (const selector of rule.selectors) {
      const pseudos = selector.pseudos ?? []
      const selectorBoundaries: SelectorBoundary[] = []

      function addBoundary(
        kind: SelectorBoundary['kind'],
        location: SourceLocation,
        argumentLocation?: SourceLocation,
      ): void {
        selectorBoundaries.push({
          kind,
          framework: 'angular',
          selectorLocation: selector.location,
          location,
          owner,
          ...(argumentLocation ? { argumentLocation } : {}),
          evidence: {
            kind: 'inferred',
            reason: `Angular ${kind} selector syntax may affect the enclosing component styling boundary`,
            locations: [owner, location, ...(argumentLocation ? [argumentLocation] : [])],
          },
        })
      }

      for (const pseudo of pseudos) {
        const kind = resolveBoundaryKind(pseudo, emulated)

        if (!kind || isNestedSyntax(pseudo.location, pseudos)) {
          continue
        }

        addBoundary(kind, pseudo.location, pseudo.argument?.location)
      }

      if (emulated) {
        const combinators = (selector.combinators ?? []).filter(
          (combinator) => !isNestedSyntax(combinator.location, pseudos),
        )

        for (const location of findDeepCombinators(combinators)) {
          addBoundary('deep', location)
        }
      }

      selectorBoundaries.sort(
        (first, second) => first.location.range.start.offset - second.location.range.start.offset,
      )

      boundaries.push(...selectorBoundaries)
    }
  }

  return { boundaries, scopeAttributes: [] }
}
