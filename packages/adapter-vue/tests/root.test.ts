import type { SourceDocument } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { ElementNode } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { parseVueDocument } from '../src/parser.js'

describe('Vue SFC root AST', () => {
  const document: SourceDocument = {
    uri: 'file:///Styles.vue',
    languageId: 'vue',
    content: `<template><div /></template>
<style scoped>.card {}</style>
<style lang="scss" src="./theme.scss" />`,
  }

  it('retains top-level stylesheet elements and attributes', () => {
    const result = parseVueDocument(document)

    expect(result.diagnostics).toEqual([])

    const styles = result.root?.children.filter(
      (node): node is ElementNode => node.type === NodeTypes.ELEMENT && node.tag === 'style',
    )

    expect(styles).toHaveLength(2)
    expect(styles?.[1]?.props).toContainEqual(
      expect.objectContaining({
        type: NodeTypes.ATTRIBUTE,
        name: 'src',
        value: expect.objectContaining({
          content: './theme.scss',
        }),
      }),
    )
  })

  it('retains the root AST when analyzing the same document repeatedly', () => {
    const first = parseVueDocument(document)
    const second = parseVueDocument(document)

    expect(first.root).toBeDefined()
    expect(second.root).toBeDefined()
    expect(second.root).toEqual(first.root)
  })
})
