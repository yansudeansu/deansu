import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it, vi } from 'vitest'
import { extractClassTokens } from '../src/class-token.js'

function createSource(value: string) {
  const document: SourceDocument = {
    uri: 'file:///component.html',
    languageId: 'html',
    content: value,
  }

  return {
    value,
    location: createSourceLocationResolver(document),
  }
}

describe('extractClassTokens', () => {
  describe('context-sensitive whitespace', () => {
    it.each([
      '\u00a0',
      '\u000b',
      '\u1680',
      '\u2003',
      '\u2028',
      '\u2029',
      '\u202f',
      '\u205f',
      '\u3000',
      '\ufeff',
    ])('distinguishes CSS and Angular whitespace %j', (separator) => {
      const source = createSource(`card${separator}active`)

      expect(extractClassTokens(source, 'static')).toMatchObject([
        { kind: 'static', name: `card${separator}active` },
      ])

      expect(extractClassTokens(source, 'static', undefined, 'angular')).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'static', name: 'active' },
      ])
    })

    it.each([' ', '\t', '\n', '\r', '\f', '\r\n'])(
      'preserves shared whitespace semantics for %j',
      (separator) => {
        const source = createSource(`card${separator}active`)

        expect(extractClassTokens(source, 'static', undefined, 'angular')).toEqual(
          extractClassTokens(source, 'static'),
        )
      },
    )

    it.each(['\u200b', '\u0085'])(
      'does not split unsupported whitespace-like characters %j',
      (separator) => {
        const source = createSource(`card${separator}active`)

        expect(extractClassTokens(source, 'static', undefined, 'angular')).toEqual(
          extractClassTokens(source, 'static'),
        )
      },
    )

    it('ignores Angular whitespace-only values', () => {
      const source = createSource('\u00a0\u2003\ufeff')

      expect(extractClassTokens(source, 'static', undefined, 'angular')).toEqual([])
    })

    it('preserves UTF-16 offsets, certainty and repeated occurrences', () => {
      const source = createSource('\u00a0🎨card\u2003active\u00a0🎨card\ufeff')
      const component = source.location(0, source.value.length)

      expect(extractClassTokens(source, 'possible', component, 'angular')).toEqual([
        {
          kind: 'possible',
          name: '🎨card',
          location: source.location(1, 7),
          component,
        },
        {
          kind: 'possible',
          name: 'active',
          location: source.location(8, 14),
          component,
        },
        {
          kind: 'possible',
          name: '🎨card',
          location: source.location(15, 21),
          component,
        },
      ])
    })
  })

  describe('tokenization', () => {
    it.each(['', ' ', '\t', '\n', '\f', '\r', ' \t\n\f\r '])(
      'ignores empty or whitespace-only values: %j',
      (value) => {
        expect(extractClassTokens(createSource(value), 'static')).toEqual([])
      },
    )

    it.each([
      ['card', ['card']],
      ['card active', ['card', 'active']],
      [' card ', ['card']],
      ['card  active', ['card', 'active']],
      ['card\tactive', ['card', 'active']],
      ['card\nactive', ['card', 'active']],
      ['card\factive', ['card', 'active']],
      ['card\ractive', ['card', 'active']],
      ['card\r\nactive', ['card', 'active']],
      [' \tcard\n\factive\r ', ['card', 'active']],
      ['card card', ['card', 'card']],
      ['b a b c', ['b', 'a', 'b', 'c']],
      ['Card CARD card', ['Card', 'CARD', 'card']],
      ['card-item card_item', ['card-item', 'card_item']],
      ['hover:bg-blue-500', ['hover:bg-blue-500']],
      ['w-[calc(100%-1rem)]', ['w-[calc(100%-1rem)]']],
      ['!important -mt-2', ['!important', '-mt-2']],
      ['sm:hover:bg-red-500', ['sm:hover:bg-red-500']],
      ['räksmörgås blå', ['räksmörgås', 'blå']],
      ['日本語 中文', ['日本語', '中文']],
      ['😀 🚀', ['😀', '🚀']],
      ['card\u00a0active', ['card\u00a0active']],
      ['card\u000bactive', ['card\u000bactive']],
      ['card\u2003active', ['card\u2003active']],
      ['card\u2028active', ['card\u2028active']],
      ['card\u2029active', ['card\u2029active']],
      ['card\uFEFFactive', ['card\uFEFFactive']],
      ['{{ variant }}', ['{{', 'variant', '}}']],
    ] as const)('extracts authored tokens from %j', (value, names) => {
      const references = extractClassTokens(createSource(value), 'static')

      expect(references).toEqual(
        names.map((name) =>
          expect.objectContaining({
            kind: 'static',
            name,
          }),
        ),
      )
    })
  })

  describe('reference kinds', () => {
    it.each(['static', 'possible'] as const)('preserves the %s reference kind', (kind) => {
      const source = createSource('card active')

      expect(extractClassTokens(source, kind)).toEqual([
        {
          kind,
          name: 'card',
          location: source.location(0, 4),
        },
        {
          kind,
          name: 'active',
          location: source.location(5, 11),
        },
      ])
    })
  })

  describe('source locations', () => {
    it('locates individual tokens without surrounding whitespace', () => {
      const source = createSource('  card \t active  ')

      expect(extractClassTokens(source, 'static')).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: source.location(2, 6),
        },
        {
          kind: 'static',
          name: 'active',
          location: source.location(9, 15),
        },
      ])
    })

    it('retains separate locations for duplicate tokens', () => {
      const source = createSource('card card')

      expect(extractClassTokens(source, 'static')).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: source.location(0, 4),
        },
        {
          kind: 'static',
          name: 'card',
          location: source.location(5, 9),
        },
      ])
    })

    it('preserves multiline source positions', () => {
      const source = createSource('card\r\nactive\nsurface')

      expect(extractClassTokens(source, 'static')).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: source.location(0, 4),
        },
        {
          kind: 'static',
          name: 'active',
          location: source.location(6, 12),
        },
        {
          kind: 'static',
          name: 'surface',
          location: source.location(13, 20),
        },
      ])
    })

    it('uses UTF-16 offsets for supplementary Unicode characters', () => {
      const source = createSource('😀 card 🚀')

      expect(extractClassTokens(source, 'static')).toEqual([
        {
          kind: 'static',
          name: '😀',
          location: source.location(0, 2),
        },
        {
          kind: 'static',
          name: 'card',
          location: source.location(3, 7),
        },
        {
          kind: 'static',
          name: '🚀',
          location: source.location(8, 10),
        },
      ])
    })

    it('delegates decoded token offsets to the supplied source mapper', () => {
      const original = createSource('c&#97;rd active')

      const location = vi.fn((start: number, end: number) => {
        const mapOffset = (offset: number) => (offset >= 2 ? offset + 4 : offset)

        return original.location(mapOffset(start), mapOffset(end))
      })

      expect(extractClassTokens({ value: 'card active', location }, 'static')).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: original.location(0, 8),
        },
        {
          kind: 'static',
          name: 'active',
          location: original.location(9, 15),
        },
      ])

      expect(location).toHaveBeenCalledTimes(2)
      expect(location).toHaveBeenNthCalledWith(1, 0, 4)
      expect(location).toHaveBeenNthCalledWith(2, 5, 11)
    })

    it('does not request locations when no tokens exist', () => {
      const source = createSource(' \t\n')
      const location = vi.fn(source.location)

      expect(extractClassTokens({ value: source.value, location }, 'static')).toEqual([])

      expect(location).not.toHaveBeenCalled()
    })
  })

  describe('component ownership', () => {
    it.each(['static', 'possible'] as const)(
      'preserves component ownership for %s references',
      (kind) => {
        const source = createSource('card active')
        const componentDocument: SourceDocument = {
          uri: 'file:///component.ts',
          languageId: 'typescript',
          content: 'class Example {}',
        }
        const component = createSourceLocationResolver(componentDocument)(
          0,
          componentDocument.content.length,
        )

        expect(extractClassTokens(source, kind, component)).toEqual([
          {
            kind,
            name: 'card',
            location: source.location(0, 4),
            component,
          },
          {
            kind,
            name: 'active',
            location: source.location(5, 11),
            component,
          },
        ])
      },
    )

    it('omits component ownership when unavailable', () => {
      const references = extractClassTokens(createSource('card'), 'static')

      expect(references).toHaveLength(1)
      expect(references[0]).not.toHaveProperty('component')
    })
  })
})
