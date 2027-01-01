import type { MarkupAttribute, MarkupAttributesEvidence } from '@deansu/contracts'

/**
 * Creates evidence from attributes already known to represent
 * serialized DOM attributes.
 *
 * Framework property normalization must happen before this step.
 */
export function createStaticAttributeEvidence(
  attributes: readonly MarkupAttribute[],
  complete: boolean,
): MarkupAttributesEvidence {
  const valuesByName = new Map<string, Set<string>>()

  for (const attribute of attributes) {
    if (attribute.namespace !== undefined || attribute.prefix !== undefined) {
      continue
    }

    const values = valuesByName.get(attribute.name)

    if (values) {
      values.add(attribute.value)
    } else {
      valuesByName.set(attribute.name, new Set([attribute.value]))
    }
  }

  return {
    complete,
    attributes: [...valuesByName].map(([name, values]) => ({
      name,
      values: [...values],
      mayBeAbsent: false,
      complete: true,
    })),
  }
}
