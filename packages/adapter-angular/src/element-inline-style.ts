import {
  BindingType,
  LiteralMap,
  LiteralPrimitive,
  ParenthesizedExpression,
  TemplateLiteral,
  Unary,
  type AST,
} from '@angular/compiler'
import type {
  InlineStyleContent,
  InlineStyleDeclarationInput,
  InlineStyleFinding,
  InlineStyleProperty,
  MarkupElementIdentity,
  SourceLocation,
  UnresolvedInlineStyle,
} from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import {
  createAttributeValueSource,
  type AngularAttributeValueSource,
} from './attribute-value-mapping.js'
import {
  createMapPropertySource,
  createStringLiteralSource,
  createTemplateLiteralSource,
  type AngularExpressionLiteralSource,
} from './expression-literal-mapping.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

type AuthoredEntry = InlineStyleProperty | UnresolvedInlineStyle

type FindingEvidence = Pick<InlineStyleFinding, 'entries' | 'content' | 'declarationInputs'>

function unwrapExpression(expression: AST): AST {
  let current = expression

  while (current instanceof ParenthesizedExpression) {
    current = current.expression
  }

  return current
}

function expressionLocation(expression: AST, source: AngularAttributeValueSource): SourceLocation {
  return source.location(expression.span.start, expression.span.end)
}

function unresolvedExpression(
  expression: AST,
  source: AngularAttributeValueSource,
): UnresolvedInlineStyle {
  return {
    kind: 'unresolved',
    expression: source.read(expression.span.start, expression.span.end),
    location: expressionLocation(expression, source),
  }
}

function readLiteralString(
  expression: AST,
  source: AngularAttributeValueSource,
): AngularExpressionLiteralSource | undefined {
  const value = unwrapExpression(expression)

  if (value instanceof LiteralPrimitive) {
    return createStringLiteralSource(value, source)
  }

  if (value instanceof TemplateLiteral) {
    return createTemplateLiteralSource(value, source)
  }

  return undefined
}

function readLiteralValue(
  expression: AST,
  source: AngularAttributeValueSource,
): string | number | boolean | null | undefined {
  const value = unwrapExpression(expression)

  if (value instanceof LiteralPrimitive) {
    const primitive: unknown = value.value

    if (
      primitive === null ||
      typeof primitive === 'string' ||
      typeof primitive === 'boolean' ||
      (typeof primitive === 'number' && Number.isFinite(primitive))
    ) {
      return primitive
    }
  }

  if (value instanceof TemplateLiteral) {
    return readLiteralString(value, source)?.value
  }

  // Bounded signed numeric literals, not general expression evaluation.
  if (value instanceof Unary) {
    const text = source.value.slice(value.span.start, value.span.end)

    if (/^[+-](?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
      const numeric = Number(text)

      if (Number.isFinite(numeric)) {
        return numeric
      }
    }
  }

  return undefined
}

/**
 * Composes the existing attribute/literal mapping with the enclosing
 * Angular template mapping. Offsets remain relative to authored content,
 * including HTML entities and escaped TypeScript template characters.
 */
function createDeclarationListContent(source: AngularExpressionLiteralSource): InlineStyleContent {
  const location = source.location(0, source.value.length)
  const offset = location.range.start.offset

  return {
    languageId: 'css',
    location,
    mappedContent: {
      value: source.value,
      ranges: Array.from({ length: source.value.length }, (_, index) => {
        const { range } = source.location(index, index + 1)

        return {
          startOffset: range.start.offset - offset,
          endOffset: range.end.offset - offset,
        }
      }),
    },
  }
}

function createPropertyEntry(
  property: string,
  propertyLocation: SourceLocation,
  location: SourceLocation,
  expression: AST,
  source: AngularAttributeValueSource,
): InlineStyleProperty {
  const value = readLiteralValue(expression, source)
  const valueLocation = expressionLocation(expression, source)
  const base = { property, propertyLocation, location, valueLocation }

  return value === undefined
    ? {
        ...base,
        kind: 'unresolved',
        expression: source.read(expression.span.start, expression.span.end),
      }
    : {
        ...base,
        kind: 'static',
        value,
      }
}

/**
 * Only established CSS property spellings are normalized here.
 * Custom property names retain their authored case.
 */
function isSupportedProperty(property: string): boolean {
  return /^(?:--[a-zA-Z0-9_-]+|-?[a-z][a-z0-9-]*)$/.test(property)
}

function normalizeDeclaration(
  entry: InlineStyleProperty,
  unit?: string,
): InlineStyleDeclarationInput | undefined {
  if (
    entry.kind !== 'static' ||
    !isSupportedProperty(entry.property) ||
    entry.value === null ||
    typeof entry.value === 'boolean'
  ) {
    return undefined
  }

  let value = String(entry.value)

  if (unit !== undefined) {
    if (
      !/^(?:[a-zA-Z]+|%)$/.test(unit) ||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)
    ) {
      return undefined
    }

    value += unit
  }

  if (!entry.property.startsWith('--')) {
    value = value.trim()
  }

  // Individual framework writes are not declaration-list injection.
  // Empty/removal writes and importance remain unresolved at this boundary.
  if (value.length === 0 || /[;{}!]/.test(value)) {
    return undefined
  }

  return {
    property: entry.property,
    value,
    location: entry.location,
    propertyLocation: entry.propertyLocation,
    valueLocation: entry.valueLocation,
  }
}

function interpretStyleMap(
  expression: LiteralMap,
  source: AngularAttributeValueSource,
  supported: boolean,
  isolated: boolean,
): FindingEvidence {
  const entries: AuthoredEntry[] = []
  const declarations: InlineStyleDeclarationInput[] = []
  let complete = supported && isolated
  const properties = new Set<string>()

  for (const [index, key] of expression.keys.entries()) {
    const value = expression.values[index]

    if (value === undefined) {
      entries.push(unresolvedExpression(expression, source))
      complete = false
      continue
    }

    if (key.kind !== 'property') {
      entries.push(unresolvedExpression(value, source))
      complete = false
      continue
    }

    const propertySource = createMapPropertySource(key, source)

    if (propertySource === undefined) {
      entries.push(unresolvedExpression(value, source))
      complete = false
      continue
    }

    const entry = createPropertyEntry(
      key.key,
      propertySource.location(0, propertySource.value.length),
      source.location(key.span.start, value.span.end),
      value,
      source,
    )

    entries.push(entry)

    if (properties.has(key.key)) {
      complete = false
    }

    properties.add(key.key)

    const declaration = normalizeDeclaration(entry)

    if (supported && declaration !== undefined) {
      declarations.push(declaration)
    } else {
      complete = false
    }
  }

  // Angular's styling instructions do not establish JavaScript object
  // member order as CSS cascade order. Preserve all known evidence but
  // avoid establishing a winner between multiple map assignments.
  if (expression.keys.length > 1 || expression.keys.length !== expression.values.length) {
    complete = false
  }

  return {
    entries,
    declarationInputs: {
      languageId: 'css',
      declarations,
      complete,
    },
  }
}

function getBindingName(name: string): string {
  if (name.startsWith('[(') && name.endsWith(')]')) {
    return name.slice(2, -2)
  }

  if (name.startsWith('[') && name.endsWith(']')) {
    return name.slice(1, -1)
  }

  if (name.startsWith('bind-')) {
    return name.slice(5)
  }

  if (name.startsWith('bindon-')) {
    return name.slice(7)
  }

  return name
}

function isStyleResolution(resolution: AngularAttributeResolution): boolean {
  if (resolution.status === 'excluded') {
    return false
  }

  const name = resolution.attribute.name

  if (resolution.status === 'static') {
    return name === 'style' || name === 'ngStyle'
  }

  const bindingName = getBindingName(name)

  return (
    bindingName === 'style' ||
    bindingName === 'ngStyle' ||
    bindingName === 'attr.style' ||
    bindingName.startsWith('style.')
  )
}

function interpretAttribute(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  native: boolean,
  special: boolean,
  isolated: boolean,
): FindingEvidence {
  const { attribute } = resolution
  const { sourceSpan, valueSpan, keySpan } = attribute

  const location = source.location(sourceSpan.start.offset, sourceSpan.end.offset)
  const valueSource = createAttributeValueSource(attribute, source)

  const unresolved: UnresolvedInlineStyle = {
    kind: 'unresolved',
    expression: valueSpan
      ? source.read(valueSpan.start.offset, valueSpan.end.offset)
      : attribute.value,
    location: valueSpan ? source.location(valueSpan.start.offset, valueSpan.end.offset) : location,
  }

  if (special) {
    return { entries: [unresolved] }
  }

  if (resolution.status === 'static' && attribute.name === 'style') {
    if (valueSource === undefined) {
      return {
        entries: attribute.value === '' && native && isolated ? [] : [unresolved],
      }
    }

    return {
      entries: native && isolated ? [] : [unresolved],
      content: createDeclarationListContent(valueSource),
    }
  }

  if (
    resolution.status !== 'dynamic' ||
    resolution.correlation.status !== 'resolved' ||
    valueSource === undefined
  ) {
    return { entries: [unresolved] }
  }

  const { binding, expression } = resolution.correlation
  const ast = unwrapExpression(expression.ast)
  const name = getBindingName(attribute.name)

  if (binding.type === BindingType.Style && keySpan) {
    const authoredProperty = /^style\.([^.]+)(?:\.([^.]+))?$/.exec(name)
    const property = authoredProperty?.[1]
    const unit = authoredProperty?.[2]

    // Angular's compiler may use a namespace marker for custom properties.
    const compilerProperty = binding.name.replace(/^--%NS%/, '--')

    if (
      property === undefined ||
      property !== compilerProperty ||
      (binding.unit ?? undefined) !== unit
    ) {
      return { entries: [unresolved] }
    }

    const rawName = source.read(keySpan.start.offset, keySpan.end.offset)
    const propertyOffset = rawName.indexOf('style.') + 'style.'.length

    if (
      propertyOffset < 'style.'.length ||
      rawName.slice(propertyOffset, propertyOffset + property.length) !== property
    ) {
      return { entries: [unresolved] }
    }

    const propertyLocation = source.location(
      keySpan.start.offset + propertyOffset,
      keySpan.start.offset + propertyOffset + property.length,
    )

    const entry = createPropertyEntry(property, propertyLocation, location, ast, valueSource)

    const declaration = normalizeDeclaration(entry, unit)

    return {
      entries: [entry],
      declarationInputs: {
        languageId: 'css',
        declarations: declaration === undefined ? [] : [declaration],
        complete: native && isolated && declaration !== undefined,
      },
    }
  }

  if (
    binding.type === BindingType.Property &&
    (binding.name === 'style' || binding.name === 'ngStyle')
  ) {
    const supported = native && binding.name === 'style'

    if (ast instanceof LiteralMap) {
      return interpretStyleMap(ast, valueSource, supported, isolated)
    }

    const literal = readLiteralString(ast, valueSource)

    if (supported && literal !== undefined) {
      return {
        // Angular style-string processing is not assumed to be identical
        // to the browser's authored CSS declaration-list processing.
        entries: [unresolved],
        content: createDeclarationListContent(literal),
      }
    }
  }

  return { entries: [unresolved] }
}

/**
 * Discovers authored element styling without inferring the final
 * runtime styling instructions or directive execution order.
 */
export function extractElementInlineStyles(
  resolutions: readonly AngularAttributeResolution[],
  source: AngularTemplateSource,
  element: SourceLocation,
  identity: MarkupElementIdentity | undefined,
  component?: SourceLocation,
): readonly InlineStyleFinding[] {
  const styles = resolutions.filter(isStyleResolution)

  const translated = resolutions.some(({ attribute }) => attribute.name === 'i18n-style')

  const isolated = styles.length === 1 && !translated

  return styles.map((resolution) => {
    const { sourceSpan } = resolution.attribute

    return {
      location: source.location(sourceSpan.start.offset, sourceSpan.end.offset),
      element,
      ...(component === undefined ? {} : { component }),
      ...interpretAttribute(
        resolution,
        source,
        identity === 'native',
        identity === 'special',
        isolated,
      ),
    }
  })
}
