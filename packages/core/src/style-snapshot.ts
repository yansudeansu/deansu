import type {
  CustomPropertyContext,
  SelectorCompound,
  SelectorTest,
  StyleDeclaration,
  StyleRule,
  StyleSelector,
} from '@deansu/contracts'
import {
  mapSnapshotLocation,
  snapshotProvenance,
  snapshotScope,
  type SourceLocationMapper,
} from './snapshot.js'

export function snapshotDeclaration(
  declaration: StyleDeclaration,
  mapLocation?: SourceLocationMapper,
): StyleDeclaration {
  return Object.freeze({
    ...declaration,
    location: mapSnapshotLocation(declaration.location, mapLocation),
    ...(declaration.propertyLocation
      ? {
          propertyLocation: mapSnapshotLocation(declaration.propertyLocation, mapLocation),
        }
      : {}),
    ...(declaration.valueLocation
      ? {
          valueLocation: mapSnapshotLocation(declaration.valueLocation, mapLocation),
        }
      : {}),
    provenance: snapshotProvenance(declaration.provenance, mapLocation),
  })
}

function snapshotSelectorTest(
  test: SelectorTest,
  mapLocation?: SourceLocationMapper,
): SelectorTest {
  const location = test.location
    ? { location: mapSnapshotLocation(test.location, mapLocation) }
    : {}
  if (test.kind === 'functional') {
    return Object.freeze({
      ...test,
      ...location,
      selectors: Object.freeze(
        test.selectors.map((pattern) => snapshotSelectorPattern(pattern, mapLocation)),
      ),
    })
  }

  if (test.kind === 'structural') {
    return Object.freeze({
      ...test,
      ...location,
      selection: Object.freeze(
        test.selection.kind === 'filtered'
          ? {
              ...test.selection,
              selectors: Object.freeze(
                test.selection.selectors.map((pattern) =>
                  snapshotSelectorPattern(pattern, mapLocation),
                ),
              ),
            }
          : { ...test.selection },
      ),
      constraint: Object.freeze({ ...test.constraint }),
    })
  }

  return Object.freeze({ ...test, ...location })
}

function snapshotSelectorPattern(
  pattern: readonly SelectorCompound[],
  mapLocation?: SourceLocationMapper,
): readonly SelectorCompound[] {
  return Object.freeze(
    pattern.map((compound) =>
      Object.freeze({
        ...compound,
        ...(compound.location
          ? { location: mapSnapshotLocation(compound.location, mapLocation) }
          : {}),
        ...(compound.combinatorLocation
          ? {
              combinatorLocation: mapSnapshotLocation(compound.combinatorLocation, mapLocation),
            }
          : {}),
        tests: Object.freeze(compound.tests.map((test) => snapshotSelectorTest(test, mapLocation))),
      }),
    ),
  )
}

function snapshotSelector(
  selector: StyleSelector,
  mapLocation?: SourceLocationMapper,
): StyleSelector {
  return Object.freeze({
    ...selector,
    ...(selector.pattern
      ? {
          pattern: snapshotSelectorPattern(selector.pattern, mapLocation),
        }
      : {}),
    location: mapSnapshotLocation(selector.location, mapLocation),
    ...(selector.pseudos !== undefined
      ? {
          pseudos: Object.freeze(
            selector.pseudos.map((pseudo) =>
              Object.freeze({
                kind: pseudo.kind,
                name: pseudo.name,
                location: mapSnapshotLocation(pseudo.location, mapLocation),
                ...(pseudo.argument !== undefined
                  ? {
                      argument: Object.freeze({
                        text: pseudo.argument.text,
                        location: mapSnapshotLocation(pseudo.argument.location, mapLocation),
                      }),
                    }
                  : {}),
              }),
            ),
          ),
        }
      : {}),
    ...(selector.attributes !== undefined
      ? {
          attributes: Object.freeze(
            selector.attributes.map((attribute) =>
              Object.freeze({
                name: attribute.name,
                location: mapSnapshotLocation(attribute.location, mapLocation),
                matcher: attribute.matcher,
                value: attribute.value,
                flags: attribute.flags,
              }),
            ),
          ),
        }
      : {}),
    ...(selector.combinators !== undefined
      ? {
          combinators: Object.freeze(
            selector.combinators.map((combinator) =>
              Object.freeze({
                name: combinator.name,
                location: mapSnapshotLocation(combinator.location, mapLocation),
              }),
            ),
          ),
        }
      : {}),
    provenance: snapshotProvenance(selector.provenance, mapLocation),
    ...(selector.specificity
      ? {
          specificity: Object.freeze([
            selector.specificity[0],
            selector.specificity[1],
            selector.specificity[2],
          ] as const),
        }
      : {}),
    ...(selector.subject ? { subject: Object.freeze({ ...selector.subject }) } : {}),
  })
}

export function snapshotStyleContext(
  context: CustomPropertyContext,
  mapLocation?: SourceLocationMapper,
): CustomPropertyContext {
  return Object.freeze({
    ...context,
    selectors: Object.freeze(
      context.selectors.map((selector) => snapshotSelector(selector, mapLocation)),
    ),
    conditions: Object.freeze(
      context.conditions.map((condition) =>
        Object.freeze({
          ...condition,
          location: mapSnapshotLocation(condition.location, mapLocation),
        }),
      ),
    ),
    scopes: Object.freeze(context.scopes.map((scope) => snapshotScope(scope, mapLocation))),
    location: mapSnapshotLocation(context.location, mapLocation),
    ...(context.layers
      ? {
          layers: Object.freeze(
            context.layers.map((layer) =>
              Object.freeze({
                ...layer,
                location: mapSnapshotLocation(layer.location, mapLocation),
              }),
            ),
          ),
        }
      : {}),
    ...(context.nesting
      ? {
          nesting: Object.freeze(
            context.nesting.map((nesting) =>
              Object.freeze({
                selectors: Object.freeze(
                  nesting.selectors.map((selector) => snapshotSelector(selector, mapLocation)),
                ),
                location: mapSnapshotLocation(nesting.location, mapLocation),
              }),
            ),
          ),
        }
      : {}),
  })
}

export function snapshotStyleRule(rule: StyleRule, mapLocation?: SourceLocationMapper): StyleRule {
  return Object.freeze({
    ...snapshotStyleContext(rule, mapLocation),
    declarations: Object.freeze(
      rule.declarations.map((declaration) => snapshotDeclaration(declaration, mapLocation)),
    ),
    provenance: snapshotProvenance(rule.provenance, mapLocation),
  })
}
