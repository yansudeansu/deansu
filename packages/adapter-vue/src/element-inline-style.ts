import { isExpression, type Node } from '@babel/types'
import {
  createAttributeInlineStyleContent,
  createJavaScriptInlineStyleContent,
  interpretInlineObject,
} from '@deansu/adapter-utils'
import type {
  InlineStyleFinding,
  InlineStyleProperty,
  MarkupAttribute,
  SourceLocation,
  UnresolvedInlineStyle,
} from '@deansu/contracts'
import { NodeTypes, type ElementNode } from '@vue/compiler-dom'
import { resolveBindingName } from './binding-name.js'
import { parseVueExpression, type VueExpression } from './expression.js'
import { collectObjectProperties, resolveObjectLiteral } from './object-properties.js'
import { normalizeVueStyleProperty, normalizeVueStyleValue } from './inline-style-normalization.js'
import type { VueSource } from './source.js'

type AuthoredEntry = InlineStyleProperty | UnresolvedInlineStyle
type Evidence = Pick<InlineStyleFinding, 'entries' | 'content' | 'declarationInputs'>

function nodeLocation(node: Node, expression: VueExpression): SourceLocation | undefined {
  return node.start == null || node.end == null
    ? undefined
    : expression.location(node.start, node.end)
}

function unwrap(node: Node): Node {
  while (
    node.type === 'ParenthesizedExpression' ||
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSTypeAssertion'
  ) {
    node = node.expression
  }

  return node
}

function literalValue(node: Node): string | number | boolean | null | undefined {
  const value = unwrap(node)

  switch (value.type) {
    case 'StringLiteral':
    case 'NumericLiteral':
    case 'BooleanLiteral':
      return value.value

    case 'NullLiteral':
      return null

    case 'TemplateLiteral':
      return value.expressions.length === 0 && value.quasis.length === 1
        ? (value.quasis[0]?.value.cooked ?? undefined)
        : undefined

    case 'UnaryExpression':
      if (
        (value.operator === '+' || value.operator === '-') &&
        value.argument.type === 'NumericLiteral'
      ) {
        return value.operator === '-' ? -value.argument.value : value.argument.value
      }

      return undefined

    default:
      return undefined
  }
}

function collectEntries(
  node: Node,
  expression: VueExpression,
  fallback: UnresolvedInlineStyle,
  depth = 0,
): readonly AuthoredEntry[] {
  const value = unwrap(node)

  function unresolved(member: Node): UnresolvedInlineStyle {
    const location = nodeLocation(member, expression)

    return location === undefined
      ? fallback
      : { kind: 'unresolved', expression: expression.read(location), location }
  }

  if (depth >= 64) {
    return [unresolved(value)]
  }

  if (value.type === 'ArrayExpression') {
    return value.elements.flatMap((member) =>
      member ? collectEntries(member, expression, fallback, depth + 1) : [],
    )
  }

  if (value.type !== 'ObjectExpression') {
    return [unresolved(value)]
  }

  return value.properties.map((member): AuthoredEntry => {
    if (member.type !== 'ObjectProperty' || member.computed) {
      return unresolved(member)
    }

    const { key } = member

    const property =
      key.type === 'Identifier' ? key.name : key.type === 'StringLiteral' ? key.value : undefined

    if (property === undefined || property === '__proto__') {
      return unresolved(member)
    }

    const location = nodeLocation(member, expression)
    const propertyLocation = nodeLocation(key, expression)
    const valueLocation = nodeLocation(member.value, expression)

    if (!location || !propertyLocation || !valueLocation) {
      return unresolved(member)
    }

    const base = { property, location, propertyLocation, valueLocation }
    const primitive = literalValue(member.value)

    return primitive === undefined
      ? {
          ...base,
          kind: 'unresolved',
          expression: expression.read(valueLocation),
        }
      : { ...base, kind: 'static', value: primitive }
  })
}

function interpretExpression(
  expression: VueExpression,
  fallback: UnresolvedInlineStyle,
  native: boolean,
  isolated: boolean,
): Evidence {
  const node = unwrap(expression.ast)

  if (!native) {
    const entries = collectEntries(node, expression, fallback)

    return { entries: entries.length > 0 ? entries : [fallback] }
  }

  if (node.type === 'ObjectExpression' || node.type === 'ArrayExpression') {
    const entries = collectEntries(node, expression, fallback)
    const interpreted = interpretInlineObject(
      entries,
      normalizeVueStyleProperty,
      normalizeVueStyleValue,
    )

    return {
      entries,
      declarationInputs: {
        languageId: 'css',
        declarations: interpreted.declarations,
        complete: isolated && interpreted.complete,
      },
    }
  }

  const value = literalValue(node)

  if (
    typeof value === 'string' &&
    (node.type === 'StringLiteral' || node.type === 'TemplateLiteral') &&
    node.start != null &&
    node.end != null
  ) {
    if (value === '') {
      return {
        entries: isolated ? [] : [fallback],
        declarationInputs: {
          languageId: 'css',
          declarations: [],
          complete: isolated,
        },
      }
    }

    const start = node.start + 1
    const raw = expression.mapped.value.slice(start, node.end - 1)

    const content = createJavaScriptInlineStyleContent(
      raw,
      value,
      node.type === 'TemplateLiteral' ? 'template' : 'string',
      (from, to) => expression.location(start + from, start + to),
    )

    if (content !== undefined) {
      return { entries: isolated ? [] : [fallback], content }
    }
  }

  return { entries: [fallback] }
}

export function extractElementInlineStyles(
  element: ElementNode,
  attributes: readonly MarkupAttribute[],
  source: VueSource,
  native: boolean,
  component?: SourceLocation,
): readonly InlineStyleFinding[] {
  const findings: InlineStyleFinding[] = []
  const elementLocation = source.location(element.loc.start.offset, element.loc.end.offset)

  const bindings = element.props
    .filter((property) => property.type === NodeTypes.DIRECTIVE)
    .filter((property) => property.name === 'bind')

  const staticStyles = attributes.filter(({ name }) => name === 'style')

  const possibleBindings = bindings.flatMap((binding) => {
    const { name, computed } = resolveBindingName(binding)

    if (name !== undefined && name !== 'style' && name !== '.style' && name !== '^style') {
      return []
    }

    const location = source.location(binding.loc.start.offset, binding.loc.end.offset)
    const expressionNode = binding.exp
    const fallback: UnresolvedInlineStyle = {
      kind: 'unresolved',
      expression: expressionNode
        ? source.read(expressionNode.loc.start.offset, expressionNode.loc.end.offset)
        : source.read(binding.loc.start.offset, binding.loc.end.offset),
      location: expressionNode
        ? source.location(expressionNode.loc.start.offset, expressionNode.loc.end.offset)
        : location,
    }

    const expression =
      expressionNode?.type === NodeTypes.SIMPLE_EXPRESSION
        ? parseVueExpression(fallback.expression, expressionNode.loc.start.offset, source)
        : undefined

    const object = !binding.arg && expression ? resolveObjectLiteral(expression.ast) : undefined
    const objectProperties = object === undefined ? undefined : collectObjectProperties(object)

    if (
      objectProperties?.complete &&
      !objectProperties.properties.some(
        ({ name }) => name === 'style' || name === '.style' || name === '^style',
      )
    ) {
      return []
    }

    return [{ binding, name, computed, location, fallback, expression, objectProperties }]
  })

  const hasShow = element.props.some(
    (property) => property.type === NodeTypes.DIRECTIVE && property.name === 'show',
  )

  const isolated = staticStyles.length + possibleBindings.length === 1 && !hasShow

  function add(location: SourceLocation, evidence: Evidence): void {
    findings.push({
      location,
      element: elementLocation,
      ...(component === undefined ? {} : { component }),
      ...evidence,
    })
  }

  for (const attribute of staticStyles) {
    if (!attribute.location) {
      continue
    }

    const unresolved: UnresolvedInlineStyle = {
      kind: 'unresolved',
      expression: attribute.value,
      location: attribute.valueLocation ?? attribute.location,
    }

    if (!native) {
      add(attribute.location, { entries: [unresolved] })
      continue
    }

    if (!attribute.valueLocation) {
      add(attribute.location, {
        entries: isolated && attribute.value === '' ? [] : [unresolved],
      })
      continue
    }

    const { start, end } = attribute.valueLocation.range
    const content = createAttributeInlineStyleContent(
      source.read(start.offset, end.offset),
      attribute.value,
      attribute.valueLocation,
    )

    add(attribute.location, {
      entries: content !== undefined && isolated ? [] : [unresolved],
      ...(content === undefined ? {} : { content }),
    })
  }

  for (const {
    binding,
    name,
    computed,
    location,
    fallback,
    expression,
    objectProperties,
  } of possibleBindings) {
    if (!expression) {
      add(location, { entries: [fallback] })
      continue
    }

    if (!binding.arg) {
      if (objectProperties === undefined) {
        add(location, { entries: [fallback] })
        continue
      }

      const { properties, complete } = objectProperties
      const style = properties.find(({ name }) => name === 'style')
      const competing = properties.some(({ name }) => name === '^style' || name === '.style')

      if (!style) {
        if (!complete || competing) {
          add(location, { entries: [fallback] })
        }

        continue
      }

      if (!isExpression(style.value)) {
        add(location, { entries: [fallback] })
        continue
      }

      add(
        location,
        interpretExpression(
          { ...expression, ast: style.value },
          fallback,
          native && !competing,
          isolated && complete && !style.uncertain,
        ),
      )
      continue
    }

    if (name !== 'style' || computed || binding.modifiers.length > 0) {
      add(location, { entries: [fallback] })
      continue
    }

    add(location, interpretExpression(expression, fallback, native, isolated))
  }

  // v-show may write display independently of explicit style bindings.
  for (const property of element.props) {
    if (property.type !== NodeTypes.DIRECTIVE || property.name !== 'show') {
      continue
    }

    const location = source.location(property.loc.start.offset, property.loc.end.offset)

    add(location, {
      entries: [
        {
          kind: 'unresolved',
          expression: source.read(property.loc.start.offset, property.loc.end.offset),
          location,
        },
      ],
    })
  }

  return findings.sort(
    (left, right) => left.location.range.start.offset - right.location.range.start.offset,
  )
}
