import type {
  CustomPropertyContext,
  CustomPropertyDefinition,
  CustomPropertyFindings,
  CustomPropertyReference,
  StyleRule,
} from '@deansu/contracts'
import { ident } from 'css-tree'

import type { CssSourceReader } from './source.js'
import { extractVarReferences } from './var-reference.js'

function createContext(rule: StyleRule): CustomPropertyContext {
  return {
    selectors: rule.selectors,
    conditions: rule.conditions,
    scopes: rule.scopes,
    location: rule.location,
    ...(rule.selectorOrigin !== undefined ? { selectorOrigin: rule.selectorOrigin } : {}),
    ...(rule.layers !== undefined ? { layers: rule.layers } : {}),
    ...(rule.nesting !== undefined ? { nesting: rule.nesting } : {}),
  }
}

export function extractCustomProperties(
  rules: readonly StyleRule[],
  source: CssSourceReader,
): CustomPropertyFindings {
  const definitions: CustomPropertyDefinition[] = []
  const references: CustomPropertyReference[] = []

  rules.forEach((rule) => {
    const context = createContext(rule)

    rule.declarations.forEach((declaration) => {
      const name = ident.decode(declaration.property)

      if (name.startsWith('--') && name.length > 2 && declaration.propertyLocation) {
        definitions.push({
          name,
          location: declaration.propertyLocation,
          declaration,
          context,
        })
      }

      if (!declaration.valueLocation) {
        return
      }

      const offset = declaration.valueLocation.range.start.offset

      extractVarReferences(declaration.value).forEach((reference) => {
        references.push({
          name: reference.name,
          location: source.resolveLocation(
            offset + reference.nameRange.start,
            offset + reference.nameRange.end,
          ),
          functionLocation: source.resolveLocation(
            offset + reference.functionRange.start,
            offset + reference.functionRange.end,
          ),
          ...(reference.fallbackRange
            ? {
                fallback: {
                  text: declaration.value.slice(
                    reference.fallbackRange.start,
                    reference.fallbackRange.end,
                  ),
                  location: source.resolveLocation(
                    offset + reference.fallbackRange.start,
                    offset + reference.fallbackRange.end,
                  ),
                },
              }
            : {}),
          declaration,
          context,
        })
      })
    })
  })

  return { definitions, references }
}
