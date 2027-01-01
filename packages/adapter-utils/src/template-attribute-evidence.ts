import type {
  MarkupAttribute,
  MarkupAttributesEvidence,
  MarkupDynamicAttribute,
} from '@deansu/contracts'

function isSupportedAttribute(name: string): boolean {
  return name === 'id' || /^(data|aria)-[a-z0-9_.-]+$/.test(name)
}

/**
 * Establishes a conservative subset of serialized template attributes.
 * Authored properties outside this subset remain unresolved.
 */
export function createTemplateAttributeEvidence(
  attributes: readonly MarkupAttribute[],
  dynamicAttributes: readonly MarkupDynamicAttribute[],
  supported: boolean,
): MarkupAttributesEvidence {
  if (
    !supported ||
    dynamicAttributes.some(
      (attribute) => attribute.kind === 'spread' || attribute.kind === 'dynamic-name',
    )
  ) {
    return { attributes: [], complete: false }
  }

  const candidates = new Map<string, Set<string>>()

  for (const attribute of attributes) {
    if (
      attribute.namespace !== undefined ||
      attribute.prefix !== undefined ||
      !isSupportedAttribute(attribute.name)
    ) {
      continue
    }

    const values = candidates.get(attribute.name) ?? new Set<string>()
    values.add(attribute.value)
    candidates.set(attribute.name, values)
  }

  return {
    complete: false,
    attributes: [...candidates].flatMap(([name, values]) => {
      if (
        values.size !== 1 ||
        dynamicAttributes.some(
          (attribute) =>
            attribute.kind === 'expression' &&
            attribute.name.toLowerCase().replace(/^attr\./, '') === name,
        )
      ) {
        return []
      }

      return [
        {
          name,
          values: [...values],
          mayBeAbsent: false,
          complete: true,
        },
      ]
    }),
  }
}
