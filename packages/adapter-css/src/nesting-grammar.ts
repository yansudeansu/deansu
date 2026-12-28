/*!
 * Block parsing adapted from CSS Tree 3.2.1 (MIT).
 *
 * Copyright (C) 2016-2026 by Roman Dvornov
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

import {
  ident,
  tokenTypes,
  type Block,
  type CssLocation,
  type CssNode,
  type List,
  type SyntaxConfig,
} from 'css-tree'

interface NestingTokenStream {
  readonly tokenIndex: number
  readonly tokenCount: number
  readonly tokenStart: number
  readonly tokenEnd: number
  readonly tokenType: number

  getTokenType(index: number): number
  getBlockTokenPairIndex(index: number): number
  isBlockOpenerTokenType(type: number): boolean
  substring(start: number, end: number): string
}

function startsCustomPropertyDeclaration(stream: NestingTokenStream): boolean {
  if (
    stream.tokenType !== tokenTypes.Ident ||
    !ident.decode(stream.substring(stream.tokenStart, stream.tokenEnd)).startsWith('--')
  ) {
    return false
  }

  for (let index = stream.tokenIndex + 1; index < stream.tokenCount; index += 1) {
    const type = stream.getTokenType(index)

    if (type !== tokenTypes.WhiteSpace && type !== tokenTypes.Comment) {
      return type === tokenTypes.Colon
    }
  }

  return false
}

// Inspect balanced tokens without consuming or rewriting the authored source.
function startsNestedRule(stream: NestingTokenStream): boolean {
  if (startsCustomPropertyDeclaration(stream)) {
    return false
  }

  for (let index = stream.tokenIndex; index < stream.tokenCount; index += 1) {
    const type = stream.getTokenType(index)

    if (type === tokenTypes.LeftCurlyBracket) {
      return true
    }

    if (
      type === tokenTypes.Semicolon ||
      type === tokenTypes.RightCurlyBracket ||
      type === tokenTypes.EOF
    ) {
      return false
    }

    if (stream.isBlockOpenerTokenType(type)) {
      const closingIndex = stream.getBlockTokenPairIndex(index)

      if (closingIndex <= index) {
        return false
      }

      index = closingIndex
    }
  }

  return false
}

interface NestingParser extends NestingTokenStream {
  readonly eof: boolean

  next(): void
  eat(type: number): void
  isDelim(code: number): boolean
  createList(): List<CssNode>
  getLocation(start: number, end: number): CssLocation | null
  Rule(): CssNode
  Declaration(): CssNode
  Atrule(isStyleBlock: boolean): CssNode
  Raw(consumer: ((code: number) => number) | null, excludeWhiteSpace: boolean): CssNode
  consumeUntilSemicolonIncluded(code: number): number
  parseWithFallback(
    consumer: (this: NestingParser) => CssNode,
    fallback: (this: NestingParser) => CssNode,
  ): CssNode
}

function consumeRaw(this: NestingParser): CssNode {
  return this.Raw(null, true)
}

function consumeRawDeclaration(this: NestingParser): CssNode {
  return this.Raw(this.consumeUntilSemicolonIncluded, true)
}

function consumeDeclaration(this: NestingParser): CssNode {
  if (this.tokenType === tokenTypes.Semicolon) {
    return consumeRawDeclaration.call(this)
  }

  const node = this.parseWithFallback(this.Declaration, consumeRawDeclaration)

  if (this.tokenType === tokenTypes.Semicolon) {
    this.next()
  }

  return node
}

function parseNestedStyleBlock(this: NestingParser): Block {
  const start = this.tokenStart
  const children = this.createList()

  this.eat(tokenTypes.LeftCurlyBracket)

  while (!this.eof && this.tokenType !== tokenTypes.RightCurlyBracket) {
    switch (this.tokenType) {
      case tokenTypes.WhiteSpace:
      case tokenTypes.Comment:
        this.next()
        break

      case tokenTypes.AtKeyword:
        children.push(this.parseWithFallback(this.Atrule.bind(this, true), consumeRaw))
        break

      default:
        if (this.isDelim(0x26) || startsNestedRule(this)) {
          children.push(this.parseWithFallback(this.Rule, consumeRaw))
        } else {
          children.push(consumeDeclaration.call(this))
        }
    }
  }

  if (!this.eof) {
    this.eat(tokenTypes.RightCurlyBracket)
  }

  const loc = this.getLocation(start, this.tokenStart)

  return {
    type: 'Block',
    ...(loc && { loc }),
    children,
  }
}

type BlockParser = (this: NestingParser, isStyleBlock: boolean) => CssNode
type RuleParser = (this: NestingParser) => CssNode
type AtruleParser = (this: NestingParser, isDeclaration?: boolean) => CssNode

interface NodeGrammar<T> {
  readonly parse: T
}

const groupingAtrules = new Set([
  'container',
  'layer',
  'media',
  'scope',
  'starting-style',
  'supports',
])

export function extendNestingGrammar(config: SyntaxConfig): SyntaxConfig {
  const block = config.node?.Block as NodeGrammar<BlockParser> | undefined
  const rule = config.node?.Rule as NodeGrammar<RuleParser> | undefined
  const atrule = config.node?.Atrule as NodeGrammar<AtruleParser> | undefined

  if (
    typeof block?.parse !== 'function' ||
    typeof rule?.parse !== 'function' ||
    typeof atrule?.parse !== 'function'
  ) {
    throw new Error('CSS nesting grammar is unavailable')
  }

  const originalBlock = block.parse
  const originalRule = rule.parse
  const originalAtrule = atrule.parse

  // Distinguish nested style rules from declaration-only descriptor blocks.
  let nestedStyleContext = false

  return {
    ...config,
    node: {
      ...config.node,
      Block: {
        ...block,
        parse(this: NestingParser, isStyleBlock: boolean): CssNode {
          return nestedStyleContext
            ? parseNestedStyleBlock.call(this)
            : originalBlock.call(this, isStyleBlock)
        },
      },
      Rule: {
        ...rule,
        parse(this: NestingParser): CssNode {
          const previousContext = nestedStyleContext
          nestedStyleContext = true

          try {
            return originalRule.call(this)
          } finally {
            nestedStyleContext = previousContext
          }
        },
      },
      Atrule: {
        ...atrule,
        parse(this: NestingParser, isDeclaration = false): CssNode {
          const previousContext = nestedStyleContext
          const name = this.substring(this.tokenStart + 1, this.tokenEnd).toLowerCase()

          nestedStyleContext = previousContext && isDeclaration && groupingAtrules.has(name)

          try {
            return originalAtrule.call(this, isDeclaration)
          } finally {
            nestedStyleContext = previousContext
          }
        },
      },
    },
  }
}
