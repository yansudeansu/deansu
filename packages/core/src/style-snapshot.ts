import type {
  CustomPropertyContext,
  StyleDeclaration,
  StyleRule,
  StyleSelector,
} from '@deansu/contracts'
import { snapshotLocation, snapshotProvenance, snapshotScope } from './snapshot.js'

export function snapshotDeclaration(declaration: StyleDeclaration): StyleDeclaration {
  return Object.freeze({
    ...declaration,
    location: snapshotLocation(declaration.location),
    ...(declaration.propertyLocation
      ? { propertyLocation: snapshotLocation(declaration.propertyLocation) }
      : {}),
    ...(declaration.valueLocation
      ? { valueLocation: snapshotLocation(declaration.valueLocation) }
      : {}),
    provenance: snapshotProvenance(declaration.provenance),
  })
}

function snapshotSelector(selector: StyleSelector): StyleSelector {
  return Object.freeze({
    ...selector,
    ...(selector.pattern
      ? {
          pattern: Object.freeze(
            selector.pattern.map((compound) =>
              Object.freeze({
                ...compound,
                tests: Object.freeze(compound.tests.map((test) => Object.freeze({ ...test }))),
              }),
            ),
          ),
        }
      : {}),
    location: snapshotLocation(selector.location),
    ...(selector.pseudos !== undefined
      ? {
          pseudos: Object.freeze(
            selector.pseudos.map((pseudo) =>
              Object.freeze({
                kind: pseudo.kind,
                name: pseudo.name,
                location: snapshotLocation(pseudo.location),
                ...(pseudo.argument !== undefined
                  ? {
                      argument: Object.freeze({
                        text: pseudo.argument.text,
                        location: snapshotLocation(pseudo.argument.location),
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
                location: snapshotLocation(attribute.location),
                matcher: attribute.matcher,
                value: attribute.value,
                flags: attribute.flags,
              }),
            ),
          ),
        }
      : {}),
    provenance: snapshotProvenance(selector.provenance),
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

export function snapshotStyleContext(context: CustomPropertyContext): CustomPropertyContext {
  return Object.freeze({
    ...context,
    selectors: Object.freeze(context.selectors.map(snapshotSelector)),
    conditions: Object.freeze(
      context.conditions.map((condition) =>
        Object.freeze({
          ...condition,
          location: snapshotLocation(condition.location),
        }),
      ),
    ),
    scopes: Object.freeze(context.scopes.map(snapshotScope)),
    location: snapshotLocation(context.location),
    ...(context.layers
      ? {
          layers: Object.freeze(
            context.layers.map((layer) =>
              Object.freeze({
                ...layer,
                location: snapshotLocation(layer.location),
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
                selectors: Object.freeze(nesting.selectors.map(snapshotSelector)),
                location: snapshotLocation(nesting.location),
              }),
            ),
          ),
        }
      : {}),
  })
}

export function snapshotStyleRule(rule: StyleRule): StyleRule {
  return Object.freeze({
    ...snapshotStyleContext(rule),
    declarations: Object.freeze(rule.declarations.map(snapshotDeclaration)),
    provenance: snapshotProvenance(rule.provenance),
  })
}
