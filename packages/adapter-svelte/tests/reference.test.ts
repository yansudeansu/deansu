import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseSvelteDocument } from '../src/parser.js'
import { extractClassReferences } from '../src/reference.js'
import { createSvelteSource } from '../src/source.js'

function analyzeClasses(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }

  const parsed = parseSvelteDocument(document)

  expect(parsed.diagnostics).toEqual([])

  if (!parsed.root) {
    throw new Error('Expected a parsed Svelte component')
  }

  const source = createSvelteSource(document)
  const result = extractClassReferences(parsed.root.fragment, source)

  expect(result.diagnostics).toEqual([])

  for (const reference of result.classReferences) {
    expect(reference.component).toEqual(source.component)
  }

  return result.classReferences.map((reference) => ({
    ...reference,
    authored: content.slice(
      reference.location.range.start.offset,
      reference.location.range.end.offset,
    ),
  }))
}

describe('extractClassReferences', () => {
  it('discovers static classes in authored order', () => {
    expect(analyzeClasses('<div class="card active card" />')).toMatchObject([
      { kind: 'static', name: 'card', authored: 'card' },
      { kind: 'static', name: 'active', authored: 'active' },
      { kind: 'static', name: 'card', authored: 'card' },
    ])
  })

  it('preserves decoded class names and original entity ranges', () => {
    expect(analyzeClasses('<div class="card&#32;act&#105;ve" />')).toMatchObject([
      { kind: 'static', name: 'card', authored: 'card' },
      { kind: 'static', name: 'active', authored: 'act&#105;ve' },
    ])
  })

  it('preserves Unicode class names and source ranges', () => {
    expect(analyzeClasses('<div class="日本語 &#128512;" />')).toMatchObject([
      { kind: 'static', name: '日本語', authored: '日本語' },
      { kind: 'static', name: '😀', authored: '&#128512;' },
    ])
  })

  it('uses HTML class whitespace conventions', () => {
    expect(analyzeClasses('<div class="one\t two\nthree\r\nfour\ffive" />')).toMatchObject([
      { kind: 'static', name: 'one' },
      { kind: 'static', name: 'two' },
      { kind: 'static', name: 'three' },
      { kind: 'static', name: 'four' },
      { kind: 'static', name: 'five' },
    ])
  })

  it('does not split classes on nonbreaking spaces', () => {
    expect(analyzeClasses('<div class="one&nbsp;two" />')).toMatchObject([
      {
        kind: 'static',
        name: 'one\u00a0two',
        authored: 'one&nbsp;two',
      },
    ])
  })

  it.each([
    '<div />',
    '<div class />',
    '<div class="" />',
    '<div class=" \t\n " />',
    '<div className="card" />',
    '<div data-class="card" />',
  ])('does not discover classes in %s', (content) => {
    expect(analyzeClasses(content)).toEqual([])
  })

  it('discovers explicit and shorthand class directives', () => {
    expect(analyzeClasses('<div class:active={enabled} class:selected />')).toMatchObject([
      { kind: 'possible', name: 'active', authored: 'active' },
      { kind: 'possible', name: 'selected', authored: 'selected' },
    ])
  })

  it('preserves hyphenated class directive names', () => {
    expect(analyzeClasses('<div class:is-active={enabled} />')).toMatchObject([
      { kind: 'possible', name: 'is-active', authored: 'is-active' },
    ])
  })

  it('combines static classes and directives in source order', () => {
    expect(analyzeClasses('<div class="card primary" class:active={enabled} />')).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'primary' },
      { kind: 'possible', name: 'active' },
    ])
  })

  it('discovers classes throughout authored template structure', () => {
    const content =
      '<section class="layout">' +
      '{#if active}<Card class="card" />' +
      '{:else}<div class:empty />{/if}' +
      '{#snippet item()}<span class="item" />{/snippet}' +
      '</section>'

    expect(analyzeClasses(content)).toMatchObject([
      { kind: 'static', name: 'layout' },
      { kind: 'static', name: 'card' },
      { kind: 'possible', name: 'empty' },
      { kind: 'static', name: 'item' },
    ])
  })

  it('does not discover classes inside scripts, comments, or raw HTML expressions', () => {
    const content =
      '<script>const text = \'<div class="script" />\'</script>' +
      '<!-- <div class="comment" /> -->' +
      '{@html \'<div class="raw" />\'}' +
      '<div class="authored" />'

    expect(analyzeClasses(content)).toMatchObject([{ kind: 'static', name: 'authored' }])
  })

  it('preserves original offsets with BOM, Unicode, and CRLF', () => {
    expect(analyzeClasses('\uFEFF😀\r\n<div class="card" class:active />')).toMatchObject([
      { kind: 'static', name: 'card', authored: 'card' },
      { kind: 'possible', name: 'active', authored: 'active' },
    ])
  })
})

describe('Svelte class expressions', () => {
  it.each([
    `<div class={'card active'} />`,
    `<div class={"card active"} />`,
    '<div class={`card active`} />',
    `<div class="{'card active'}" />`,
  ])('discovers literal classes in %s', (content) => {
    expect(analyzeClasses(content)).toMatchObject([
      { kind: 'static', name: 'card', authored: 'card' },
      { kind: 'static', name: 'active', authored: 'active' },
    ])
  })

  it('maps JavaScript escapes to original source ranges', () => {
    expect(analyzeClasses(String.raw`<div class={'c\u0061rd active'} />`)).toMatchObject([
      { kind: 'static', name: 'card', authored: String.raw`c\u0061rd` },
      { kind: 'static', name: 'active', authored: 'active' },
    ])
  })

  it('discovers conditional class alternatives', () => {
    expect(analyzeClasses(`<div class={active ? 'on' : 'off'} />`)).toMatchObject([
      { kind: 'possible', name: 'on', authored: 'on' },
      { kind: 'possible', name: 'off', authored: 'off' },
    ])
  })

  it('discovers nested arrays and object class keys', () => {
    expect(
      analyzeClasses(
        `<div class={['card', ['nested'], { active, fixed: true, hidden: false }]} />`,
      ),
    ).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'nested' },
      { kind: 'possible', name: 'active' },
      { kind: 'static', name: 'fixed' },
    ])
  })

  it('discovers multiple classes in quoted object keys', () => {
    expect(analyzeClasses(`<div class={{ 'card active': enabled }} />`)).toMatchObject([
      { kind: 'possible', name: 'card', authored: 'card' },
      { kind: 'possible', name: 'active', authored: 'active' },
    ])
  })

  it('respects duplicate object keys', () => {
    expect(
      analyzeClasses(`<div class={{ active: true, active: false, fixed: true }} />`),
    ).toMatchObject([{ kind: 'static', name: 'fixed' }])
  })

  it('preserves uncertainty from computed keys and spreads', () => {
    expect(
      analyzeClasses(`<div class={{ fixed: true, [name]: true, ...classes }} />`),
    ).toMatchObject([
      { kind: 'possible', name: 'fixed' },
      { kind: 'unresolved', expression: '[name]: true' },
      { kind: 'unresolved', expression: '...classes' },
    ])
  })

  it('preserves logical expression uncertainty', () => {
    expect(analyzeClasses(`<div class={enabled && 'active'} />`)).toMatchObject([
      { kind: 'unresolved', expression: 'enabled' },
      { kind: 'possible', name: 'active' },
    ])
  })

  it.each(['||', '??'])('discovers alternatives for %s', (operator) => {
    expect(analyzeClasses(`<div class={classes ${operator} 'fallback'} />`)).toMatchObject([
      { kind: 'unresolved', expression: 'classes' },
      { kind: 'possible', name: 'fallback' },
    ])
  })

  it.each(['classes', 'getClasses()', 'styles.card', '`card-${variant}`', "'card-' + variant"])(
    'preserves unsupported expressions: %s',
    (expression) => {
      expect(analyzeClasses(`<div class={${expression}} />`)).toMatchObject([
        { kind: 'unresolved', expression, authored: expression },
      ])
    },
  )

  it('preserves static tokens surrounding interpolation', () => {
    expect(analyzeClasses('<div class="card {variant} active" />')).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'unresolved', expression: 'variant' },
      { kind: 'static', name: 'active' },
    ])
  })

  it('does not discover incomplete interpolated class tokens', () => {
    expect(analyzeClasses('<div class="card prefix-{variant}-suffix active" />')).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'unresolved', expression: 'variant' },
      { kind: 'static', name: 'active' },
    ])
  })

  it('does not treat adjacent dynamic fragments as complete class tokens', () => {
    expect(analyzeClasses('<div class="{prefix}middle{suffix}" />')).toMatchObject([
      { kind: 'unresolved', expression: 'prefix' },
      { kind: 'unresolved', expression: 'suffix' },
    ])
  })

  it('recognizes literal class directive conditions', () => {
    expect(
      analyzeClasses('<div class:active={true} class:hidden={false} class:selected />'),
    ).toMatchObject([
      { kind: 'static', name: 'active' },
      { kind: 'possible', name: 'selected' },
    ])
  })

  it('rejects reserved JavaScript keywords in shorthand attributes', () => {
    const result = parseSvelteDocument({
      uri: 'file:///Example.svelte',
      languageId: 'svelte',
      content: '<div {class} />',
    })

    expect(result.root).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'svelte-parse-error',
        severity: 'error',
        source: 'svelte',
      },
    ])
  })
})

describe('Svelte attribute spread classes', () => {
  it.each([
    `<div {...{ class: 'card' }} />`,
    `<div {...{ 'class': 'card' }} />`,
    `<div {...{ ['class']: 'card' }} />`,
    `<div {...{ ...props, class: 'card' }} />`,
    `<div {...{ class: 'card', id: 'example' }} />`,
    `<div {...props} class="card" />`,
    `<div class="old" {...{ class: 'card' }} />`,
    `<div {...{ class: 'old' }} class="card" />`,
    `<div {...{ class: 'old', class: 'card' }} />`,
  ])('discovers the effective authored class in %s', (content) => {
    expect(analyzeClasses(content)).toMatchObject([
      { kind: 'static', name: 'card', authored: 'card' },
    ])
  })

  it.each([
    `<div {...{ class: 'card', ...props }} />`,
    `<div {...{ class: 'card', [name]: value }} />`,
    `<div class="card" {...props} />`,
    `<div {...{ class: 'card' }} {...props} />`,
  ])('preserves override uncertainty in %s', (content) => {
    expect(analyzeClasses(content)).toMatchObject([
      { kind: 'possible', name: 'card', authored: 'card' },
    ])
  })

  it('discovers unresolved class-bearing spread values', () => {
    expect(analyzeClasses('<div {...{ class: classes }} />')).toMatchObject([
      { kind: 'unresolved', expression: 'classes', authored: 'classes' },
    ])
  })

  it('preserves classes when a spread has unrelated known attributes', () => {
    expect(analyzeClasses(`<div class="card" {...{ id: 'example' }} />`)).toMatchObject([
      { kind: 'static', name: 'card' },
    ])
  })

  it('does not discover classes from unrelated spread properties', () => {
    expect(analyzeClasses(`<div {...{ id: 'card', title: 'active' }} />`)).toEqual([])
  })

  it('does not invent class names for opaque spreads', () => {
    expect(analyzeClasses('<div {...props} />')).toEqual([])
  })

  it('preserves class directives independently of spread overrides', () => {
    expect(analyzeClasses(`<div class="old" class:active {...{ class: 'card' }} />`)).toMatchObject(
      [
        { kind: 'possible', name: 'active' },
        { kind: 'static', name: 'card' },
      ],
    )
  })

  it('does not apply spread uncertainty to other elements', () => {
    expect(
      analyzeClasses('<section class="layout"><div class="card" {...props} /></section>'),
    ).toMatchObject([
      { kind: 'static', name: 'layout' },
      { kind: 'possible', name: 'card' },
    ])
  })

  it('removes earlier class values when explicitly replaced with null', () => {
    expect(analyzeClasses('<div class="card" {...{ class: null }} />')).toEqual([])
  })
})

describe('Svelte TypeScript class expressions', () => {
  it.each([
    "'card' as string",
    "'card' satisfies string",
    "('card')",
    "('card' as string)!",
    "'card' as const",
  ])('discovers literal classes through %s', (expression) => {
    expect(
      analyzeClasses(`<script lang="ts"></script><div class={${expression}} />`),
    ).toMatchObject([{ kind: 'static', name: 'card', authored: 'card' }])
  })

  it.each(['classes!', 'classes as string', 'classes satisfies string'])(
    'preserves unresolved expressions through %s',
    (expression) => {
      expect(
        analyzeClasses(`<script lang="ts"></script><div class={${expression}} />`),
      ).toMatchObject([{ kind: 'unresolved', expression: 'classes', authored: 'classes' }])
    },
  )
})
