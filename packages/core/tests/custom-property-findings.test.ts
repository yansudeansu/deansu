import type { CustomPropertyContext, StyleDeclaration } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import {
  createCustomPropertyFindingsSnapshot,
  type CustomPropertyDocumentFindings,
} from '../src/custom-property-findings.js'

const uri = 'file:///styles.css'

function createLocation(start: number, end: number) {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function expectFrozen(value: unknown): void {
  if (typeof value !== 'object' || value === null) {
    return
  }

  expect(Object.isFrozen(value)).toBe(true)
  Object.values(value).forEach(expectFrozen)
}

describe('createCustomPropertyFindingsSnapshot', () => {
  it('creates an immutable empty snapshot', () => {
    const findings: CustomPropertyDocumentFindings = {
      documentUri: uri,
      definitions: [],
      references: [],
    }

    const snapshot = createCustomPropertyFindingsSnapshot(findings)

    expect(snapshot).toEqual(findings)
    expect(snapshot).not.toBe(findings)
    expectFrozen(snapshot)
  })

  it('preserves and protects complete custom property findings', () => {
    const specificity: [number, number, number] = [0, 1, 1]

    const subject = {
      typeName: 'button',
      pseudoElement: null,
    }

    const selector = {
      text: 'button.card',
      specificity,
      subject,
      location: createLocation(0, 11),
      provenance: { kind: 'authored' as const },
    }

    const condition = {
      kind: 'media' as const,
      text: '@media screen',
      mediaType: 'screen' as const,
      location: createLocation(0, 13),
    }

    const layer = {
      name: 'components',
      location: createLocation(0, 17),
    }

    const scope = {
      kind: 'css-scope' as const,
      text: '@scope (.card)',
      location: createLocation(0, 14),
    }

    const context = {
      selectors: [selector],
      conditions: [condition],
      scopes: [scope],
      layers: [layer],
      nesting: [
        {
          selectors: [selector],
          location: createLocation(0, 40),
        },
      ],
      selectorOrigin: 'authored',
      location: createLocation(0, 40),
    } satisfies CustomPropertyContext

    const declaration = {
      property: '--accent',
      normalizedProperty: '--accent',
      value: 'var(--primary, blue)',
      important: true,
      location: createLocation(8, 39),
      propertyLocation: createLocation(8, 16),
      valueLocation: createLocation(18, 38),
      provenance: {
        kind: 'generated' as const,
        generator: 'example',
        originalLocations: [createLocation(50, 81)],
      },
    } satisfies StyleDeclaration

    const fallback = {
      text: ' blue',
      location: createLocation(32, 37),
    }

    const definition = {
      name: '--accent',
      location: declaration.propertyLocation,
      declaration,
      context,
    }

    const reference = {
      name: '--primary',
      location: createLocation(22, 31),
      functionLocation: createLocation(18, 38),
      fallback,
      declaration,
      context,
    }

    const findings = {
      documentUri: uri,
      definitions: [definition],
      references: [reference],
    } satisfies CustomPropertyDocumentFindings

    const snapshot = createCustomPropertyFindingsSnapshot(findings)
    const original = JSON.stringify(snapshot)

    expect(snapshot).toEqual(findings)
    expectFrozen(snapshot)

    definition.name = '--changed'
    reference.name = '--changed'
    reference.location.range.start.offset = 100
    declaration.value = 'changed'
    declaration.normalizedProperty = '--changed'
    declaration.propertyLocation.range.end.offset = 100
    declaration.provenance.originalLocations.length = 0
    selector.text = '.changed'
    specificity[1] = 100
    subject.typeName = 'input'
    condition.text = '@media print'
    layer.name = 'changed'
    scope.text = '@scope (.changed)'
    fallback.text = 'changed'

    context.selectors.length = 0
    context.nesting.length = 0
    findings.definitions.length = 0
    findings.references.length = 0

    expect(JSON.stringify(snapshot)).toBe(original)
  })

  it('preserves unavailable optional metadata', () => {
    const declaration: StyleDeclaration = {
      property: 'color',
      value: 'var(--primary)',
      important: false,
      location: createLocation(0, 21),
      provenance: { kind: 'unknown' },
    }

    const context: CustomPropertyContext = {
      selectors: [
        {
          text: '.card',
          location: createLocation(0, 5),
          provenance: { kind: 'authored' },
        },
      ],
      conditions: [],
      scopes: [],
      location: createLocation(0, 21),
    }

    const findings: CustomPropertyDocumentFindings = {
      documentUri: uri,
      definitions: [],
      references: [
        {
          name: '--primary',
          location: createLocation(11, 20),
          functionLocation: createLocation(7, 21),
          declaration,
          context,
        },
      ],
    }

    const snapshot = createCustomPropertyFindingsSnapshot(findings)

    expect(snapshot).toEqual(findings)
    expectFrozen(snapshot)
  })
})
