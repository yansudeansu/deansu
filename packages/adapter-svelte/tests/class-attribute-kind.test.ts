import { describe, expect, it } from 'vitest'
import {
  classifyClassAttribute,
  type ClassAttributeContext,
  type ClassAttributeKind,
} from '../src/class-attribute-kind.js'

interface ClassificationCase {
  readonly name: string
  readonly html: ClassAttributeKind
  readonly htmlSpread: ClassAttributeKind
  readonly other: ClassAttributeKind
}

const cases: readonly ClassificationCase[] = [
  {
    name: 'class',
    html: 'class',
    htmlSpread: 'class',
    other: 'class',
  },
  ...['CLASS', 'Class', 'cLaSs'].map((name): ClassificationCase => ({
    name,
    html: 'coerced-class',
    htmlSpread: 'competing',
    other: 'competing',
  })),
  ...['className', 'classname', 'CLASSNAME', 'ClassName'].map((name): ClassificationCase => ({
    name,
    html: 'unrelated',
    htmlSpread: 'competing',
    other: 'competing',
  })),
  ...[
    'id',
    'style',
    'data-class',
    'aria-class',
    'class-name',
    'classList',
    'class:list',
    'x:class',
    'classNames',
    '',
  ].map((name): ClassificationCase => ({
    name,
    html: 'unrelated',
    htmlSpread: 'unrelated',
    other: 'unrelated',
  })),
]

const contexts: readonly ClassAttributeContext[] = ['html', 'foreign', 'unknown']

describe('class attribute classification', () => {
  for (const context of contexts) {
    for (const hasSpread of [false, true]) {
      describe(context + (hasSpread ? ' with spreads' : ' without spreads'), () => {
        it.each(cases)('classifies "$name"', (entry) => {
          const expected =
            context === 'html' ? (hasSpread ? entry.htmlSpread : entry.html) : entry.other

          expect(classifyClassAttribute(entry.name, context, hasSpread)).toBe(expected)
        })
      })
    }
  }
})
