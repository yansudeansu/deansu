import { HtmlParser, parseTemplate } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import { resolveStaticClassPrefix } from '../src/static-class-prefix.js'

function parse(content: string) {
  const uri = 'file:///prefix.component.html'

  const authored = new HtmlParser().parse(content, uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  const transformed = parseTemplate(content, uri, {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  expect(authored.errors).toEqual([])
  expect(transformed.errors ?? []).toEqual([])

  const elements = collectAuthoredElements(authored.rootNodes)
  const element = elements[0]?.element

  if (element === undefined) {
    throw new Error('Expected an authored element')
  }

  return {
    element,
    nodes: transformed.nodes,
    index: createBindingIndex(transformed.nodes),
  }
}

describe('resolveStaticClassPrefix', () => {
  it.each([
    ['<div></div>', null],
    ['<div [class]="value"></div>', null],
    ['<div class=""></div>', ''],
    ['<div class></div>', ''],
    ['<div class=" "></div>', ''],
    ['<div class="   "></div>', ''],
    ['<div class="card"></div>', 'card'],
    ['<div class=" card  active "></div>', 'card active'],
    ['<div class="card card"></div>', 'card card'],
    ['<div class="card&#9;active"></div>', 'card active'],
    ['<div class="card&#10;active"></div>', 'card active'],
    ['<div class="card&nbsp;active"></div>', 'card active'],
    ['<div class="&nbsp;"></div>', ''],
    ['<div class="card" [class]="value"></div>', 'card'],
    ['<div [class]="value" class="card"></div>', 'card'],
    ['<div class="card {{ variant }}"></div>', null],
    ['<div class="{{ variant }}"></div>', null],
    ['<div class="card" class="{{ variant }}"></div>', 'card'],
    ['<div class="card" [attr.class]="value"></div>', 'card'],
    ['<div class="card" [class.active]="true"></div>', 'card'],
    ['<div class="card" *ngIf="visible"></div>', 'card'],
    ['@if (visible) { <div class="card"></div> }', 'card'],
    ['<input class="card">', 'card'],
    ['<div class="card" ngClass=""></div>', 'card'],
    ['<div class="card" class="active"></div>', 'card active'],
    ['<div class="" class="card"></div>', ' card'],
    ['<div class="card" class=""></div>', 'card '],
    ['<div class="" class=""></div>', ' '],
    ['<div class="card" class="card"></div>', 'card card'],
    ['<div class="card&nbsp;active" class="selected"></div>', 'card active selected'],
    ['<div class="selected" class="card&nbsp;active"></div>', 'selected card active'],
    ['<div class="&nbsp;" class="card"></div>', ' card'],
    ['<div class="card" class="active" [class]="value"></div>', 'card active'],
    ['<div class="card" class="active" ngClass=""></div>', 'card active'],
    ['<ng-template class="card"></ng-template>', undefined],
    ['<ng-container class="card"></ng-container>', undefined],
    ['<ng-content></ng-content>', undefined],
  ] satisfies [string, string | null | undefined][])(
    'resolves the static prefix for %s',
    (content, expected) => {
      const { element, index } = parse(content)

      expect(resolveStaticClassPrefix(element, index)).toBe(expected)
    },
  )

  it('preserves uncertainty when transformed evidence is missing', () => {
    const { element } = parse('<div class="card"></div>')

    expect(resolveStaticClassPrefix(element, createBindingIndex([]))).toBeUndefined()
  })

  it('preserves uncertainty when transformed evidence is ambiguous', () => {
    const { element, nodes } = parse('<div class="card"></div>')

    expect(
      resolveStaticClassPrefix(element, createBindingIndex([...nodes, ...nodes])),
    ).toBeUndefined()
  })
})
