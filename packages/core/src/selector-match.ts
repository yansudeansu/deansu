import type { MarkupElement, SelectorCompound, SelectorTest } from '@deansu/contracts'
import { asciiLowercase } from './ascii.js'
import { matchAttributeEvidence } from './attribute-evidence-match.js'
import { matchClassMembership } from './class-membership-match.js'
import type { ContextualSelectorMatch } from './contextual-selector-outcome.js'
import { matchesDocumentAttribute, matchesHtmlAttribute } from './html-attribute-match.js'
import { evaluateMarkupParent, evaluateMarkupSiblingSequence } from './markup-relationships.js'
import {
  getInclusiveSiblings,
  getPrecedingSiblings,
  haveSameElementType,
} from './markup-siblings.js'
import { evaluateSelectorPositionRange } from './selector-position.js'
import {
  combineAlternativeMatches,
  combineRequiredMatches,
  negateSelectorMatch,
} from './selector-match-outcome.js'

export type SelectorMatch = 'match' | 'no-match' | 'conditional' | 'unsupported'

const maxFunctionalDepth = 32
const maxSelectorCompounds = 256
const maxEvaluationOperations = 65536

/**
 * Identifies paths eligible for standards-mode HTML document analysis.
 *
 * Authored template structures do not establish rendered document paths.
 */
export function isSupportedDocumentPath(path: readonly MarkupElement[]): boolean {
  return (
    path[0] !== undefined &&
    asciiLowercase(path[0].tagName) === 'html' &&
    path.every(
      (element) =>
        element.structure !== 'template' &&
        (element.namespace === undefined || element.namespace === 'http://www.w3.org/1999/xhtml'),
    )
  )
}

function isEstablishedContextualDocumentPath(path: readonly MarkupElement[]): boolean {
  const root = path[0]

  return (
    root !== undefined &&
    asciiLowercase(root.tagName) === 'html' &&
    (root.namespace === undefined || root.namespace === 'http://www.w3.org/1999/xhtml') &&
    path.every(
      (element) =>
        element.structure === 'document' &&
        (element.identity === undefined || element.identity === 'native') &&
        (element.structuralEvidence === undefined ||
          element.structuralEvidence.presence === 'established'),
    ) &&
    getInclusiveSiblings(path) !== undefined
  )
}

function attribute(element: MarkupElement, name: string): string | undefined {
  return element.attributes.find((item) => item.namespace === undefined && item.name === name)
    ?.value
}

function matchesStaticTest(test: SelectorTest, element: MarkupElement, depth: number): boolean {
  switch (test.kind) {
    case 'type':
      return asciiLowercase(test.name) === asciiLowercase(element.tagName)

    case 'class':
      return (
        attribute(element, 'class')
          ?.split(/[\t\n\f\r ]+/)
          .includes(test.name) ?? false
      )

    case 'id':
      return attribute(element, 'id') === test.name

    case 'attribute':
      return matchesHtmlAttribute(test, element)

    case 'functional':
    case 'structural':
      return false

    case 'root':
      return depth === 0

    case 'universal':
    case 'hover':
      return true
  }
}

interface EvaluationBudget {
  remaining: number
  readonly mode: 'document' | 'contextual'
}

function consumeOperation(budget: EvaluationBudget): boolean {
  if (budget.remaining === 0) {
    return false
  }

  budget.remaining -= 1
  return true
}

function evaluateSelectorPattern(
  pattern: readonly SelectorCompound[],
  path: readonly MarkupElement[],
  requiresSiblingEvidence: boolean,
  depth: number,
  budget: EvaluationBudget,
): ContextualSelectorMatch {
  const memo = new Map<string, Map<number, ContextualSelectorMatch>>()
  const elementIds = new Map<MarkupElement, number>()

  function getPathKey(currentPath: readonly MarkupElement[]): string {
    return currentPath
      .map((element) => {
        let id = elementIds.get(element)

        if (id === undefined) {
          id = elementIds.size
          elementIds.set(element, id)
        }

        return id
      })
      .join('/')
  }

  if (
    requiresSiblingEvidence &&
    (budget.mode === 'document' || isEstablishedContextualDocumentPath(path))
  ) {
    for (let depth = 1; depth < path.length; depth += 1) {
      const parent = path[depth - 1]
      const element = path[depth]

      if (
        !parent ||
        !element ||
        !parent.children.includes(element) ||
        new Set(parent.children).size !== parent.children.length
      ) {
        return 'unsupported'
      }
    }
  }

  function evaluate(step: number, currentPath: readonly MarkupElement[]): ContextualSelectorMatch {
    if (!consumeOperation(budget)) {
      return 'unsupported'
    }

    const element = currentPath.at(-1)
    const compound = pattern[step]

    if (!element || !compound || new Set(currentPath).size !== currentPath.length) {
      return 'unsupported'
    }

    const key = getPathKey(currentPath)
    let entries = memo.get(key)

    if (!entries) {
      entries = new Map()
      memo.set(key, entries)
    }

    const cached = entries.get(step)

    if (cached !== undefined) {
      return cached
    }

    const result = evaluateCompound(step, currentPath, element, compound)
    entries.set(step, result)

    return result
  }

  function evaluateCompound(
    step: number,
    currentPath: readonly MarkupElement[],
    element: MarkupElement,
    compound: SelectorCompound,
  ): ContextualSelectorMatch {
    if (
      (budget.mode === 'document' && !isSupportedDocumentPath(currentPath)) ||
      (budget.mode === 'document' &&
        requiresSiblingEvidence &&
        (element.dynamicAttributes?.length ?? 0) > 0)
    ) {
      return 'unsupported'
    }

    let result: ContextualSelectorMatch = 'match'

    for (const test of compound.tests) {
      if (!consumeOperation(budget)) {
        return 'unsupported'
      }

      const constraint = evaluateTest(test, element, currentPath)

      result = combineRequiredMatches(result, constraint)

      if (result === 'no-match') {
        return result
      }
    }

    if (step === 0) {
      return result
    }

    return combineRequiredMatches(
      result,
      evaluateRelationship(step, currentPath, element, compound.combinator),
    )
  }

  function evaluateTest(
    test: SelectorTest,
    element: MarkupElement,
    currentPath: readonly MarkupElement[],
  ): ContextualSelectorMatch {
    if (budget.mode === 'contextual' && test.kind === 'type') {
      const establishedDocument = isEstablishedContextualDocumentPath(currentPath)

      if (!establishedDocument && element.identity !== 'native') {
        return 'uncertain'
      }

      if (element.namespace === undefined && !establishedDocument) {
        const exact = test.name === element.tagName
        const folded = asciiLowercase(test.name) === asciiLowercase(element.tagName)

        return exact ? 'match' : folded ? 'uncertain' : 'no-match'
      }

      const htmlElement =
        element.namespace === undefined || element.namespace === 'http://www.w3.org/1999/xhtml'

      const matches = htmlElement
        ? asciiLowercase(test.name) === asciiLowercase(element.tagName)
        : test.name === element.tagName

      return matches ? 'match' : 'no-match'
    }

    if (budget.mode === 'contextual') {
      const establishedDocument = isEstablishedContextualDocumentPath(currentPath)

      if (test.kind === 'root') {
        return establishedDocument ? (currentPath.length === 1 ? 'match' : 'no-match') : 'uncertain'
      }

      if (test.kind === 'universal' || test.kind === 'hover') {
        if (!establishedDocument && element.identity !== 'native') {
          return 'uncertain'
        }

        return test.kind === 'hover' ? 'conditional' : 'match'
      }

      if (test.kind === 'id' && element.attributeEvidence) {
        if (!establishedDocument && element.identity !== 'native') {
          return 'uncertain'
        }

        return matchAttributeEvidence(
          {
            kind: 'attribute',
            name: 'id',
            operator: '=',
            value: test.name,
            caseSensitivity: 'sensitive',
          },
          element.attributeEvidence,
          element.namespace === undefined || element.namespace === 'http://www.w3.org/1999/xhtml',
        )
      }

      if (test.kind === 'id' && !establishedDocument) {
        return 'uncertain'
      }
    }

    if (test.kind === 'structural') {
      return evaluateStructuralTest(test, currentPath)
    }

    if (test.kind === 'functional') {
      if (depth >= maxFunctionalDepth || test.selectors.length === 0) {
        return 'unsupported'
      }

      let result: ContextualSelectorMatch = 'no-match'

      for (const argument of test.selectors) {
        if (!consumeOperation(budget)) {
          return 'unsupported'
        }

        result = combineAlternativeMatches(
          result,
          evaluatePattern(argument, currentPath, depth + 1, budget),
        )

        if (result === 'match') {
          break
        }
      }

      return test.name === 'not' ? negateSelectorMatch(result) : result
    }

    if (budget.mode === 'contextual') {
      if (test.kind === 'class') {
        return matchClassMembership(test.name, element.classEvidence)
      }

      if (test.kind === 'attribute') {
        const htmlElement =
          element.namespace === undefined || element.namespace === 'http://www.w3.org/1999/xhtml'

        const name = htmlElement ? asciiLowercase(test.name) : test.name

        if (name === 'class' && element.classEvidence !== undefined) {
          const evidence = element.classEvidence

          if (test.operator === '~=') {
            return matchClassMembership(
              test.value,
              evidence,
              test.caseSensitivity === 'ascii-insensitive',
            )
          }

          if (
            isEstablishedContextualDocumentPath(currentPath) &&
            (element.dynamicAttributes?.length ?? 0) === 0 &&
            evidence.complete &&
            evidence.possible.length === 0
          ) {
            return matchesDocumentAttribute(test, element, htmlElement) ? 'match' : 'no-match'
          }

          if (test.operator === null) {
            if (evidence.established.length > 0) {
              return 'match'
            }

            if (evidence.complete && evidence.possible.length > 0) {
              return 'conditional'
            }
          }

          return 'uncertain'
        }

        if (element.attributeEvidence) {
          if (!isEstablishedContextualDocumentPath(currentPath) && element.identity !== 'native') {
            return 'uncertain'
          }

          if (
            element.namespace === undefined &&
            !isEstablishedContextualDocumentPath(currentPath)
          ) {
            // Establish a result only when both namespace
            // interpretations agree.
            const htmlMatch = matchAttributeEvidence(test, element.attributeEvidence, true)
            const foreignMatch = matchAttributeEvidence(test, element.attributeEvidence, false)

            return htmlMatch === foreignMatch ? htmlMatch : 'uncertain'
          }

          return matchAttributeEvidence(test, element.attributeEvidence, htmlElement)
        }

        if (
          !isEstablishedContextualDocumentPath(currentPath) ||
          (element.dynamicAttributes?.length ?? 0) > 0
        ) {
          return 'uncertain'
        }

        return matchesDocumentAttribute(test, element, htmlElement) ? 'match' : 'no-match'
      }

      if (test.kind === 'id' && (element.dynamicAttributes?.length ?? 0) > 0) {
        return 'uncertain'
      }
    }

    if (test.kind === 'attribute' && (element.dynamicAttributes?.length ?? 0) > 0) {
      return 'unsupported'
    }

    if (!matchesStaticTest(test, element, currentPath.length - 1)) {
      return 'no-match'
    }

    return test.kind === 'hover' ? 'conditional' : 'match'
  }

  function hasUncertainDocumentChildren(parent: MarkupElement): boolean {
    return (
      (parent.structuralEvidence !== undefined &&
        parent.structuralEvidence.children !== 'established') ||
      parent.children.some(
        (child) =>
          child.structure !== 'document' ||
          (child.identity !== undefined && child.identity !== 'native') ||
          (child.structuralEvidence !== undefined &&
            (child.structuralEvidence.presence !== 'established' ||
              child.structuralEvidence.multiplicity !== 'single')),
      )
    )
  }

  function evaluateStructuralTest(
    test: Extract<SelectorTest, { kind: 'structural' }>,
    currentPath: readonly MarkupElement[],
  ): ContextualSelectorMatch {
    const element = currentPath.at(-1)
    const siblings = getInclusiveSiblings(currentPath)
    const documentParent = currentPath.at(-2)

    if (
      budget.mode === 'contextual' &&
      isEstablishedContextualDocumentPath(currentPath) &&
      documentParent &&
      hasUncertainDocumentChildren(documentParent)
    ) {
      return 'uncertain'
    }

    if (budget.mode === 'contextual' && !isEstablishedContextualDocumentPath(currentPath)) {
      const parent = currentPath.at(-2)

      if (
        !parent ||
        evaluateMarkupSiblingSequence(parent) !== 'established' ||
        !element ||
        evaluateMarkupParent(parent, element) !== 'established'
      ) {
        return 'uncertain'
      }
    }

    if (!element || !siblings) {
      return 'unsupported'
    }

    const target = element
    const targetIndex = siblings.indexOf(target)

    if (targetIndex < 0) {
      return 'unsupported'
    }

    const ancestors = currentPath.slice(0, -1)

    function membership(sibling: MarkupElement): ContextualSelectorMatch {
      if (!consumeOperation(budget)) {
        return 'unsupported'
      }

      if (budget.mode === 'document' && sibling.structure === 'template') {
        return 'unsupported'
      }

      switch (test.selection.kind) {
        case 'all':
          return 'match'

        case 'same-type':
          if (sibling === target) {
            return 'match'
          }

          if (
            budget.mode === 'contextual' &&
            !isEstablishedContextualDocumentPath(currentPath) &&
            (target.namespace === undefined || sibling.namespace === undefined)
          ) {
            return asciiLowercase(target.tagName) !== asciiLowercase(sibling.tagName)
              ? 'no-match'
              : 'uncertain'
          }

          return haveSameElementType(target, sibling) ? 'match' : 'no-match'

        case 'filtered': {
          if (depth >= maxFunctionalDepth || test.selection.selectors.length === 0) {
            return 'unsupported'
          }

          const siblingPath = [...ancestors, sibling]

          if (
            budget.mode === 'document' &&
            siblingPath.some(
              (element) =>
                (element.dynamicAttributes?.length ?? 0) > 0 ||
                element.classEvidence?.complete === false ||
                (element.classEvidence?.possible.length ?? 0) > 0,
            )
          ) {
            return 'unsupported'
          }

          let result: ContextualSelectorMatch = 'no-match'

          for (const argument of test.selection.selectors) {
            if (!consumeOperation(budget)) {
              return 'unsupported'
            }

            result = combineAlternativeMatches(
              result,
              evaluatePattern(argument, siblingPath, depth + 1, budget),
            )

            if (result === 'match') {
              break
            }
          }

          return result
        }
      }
    }

    const targetMembership = membership(target)

    if (targetMembership === 'no-match') {
      return 'no-match'
    }

    let minimum = 1
    let maximum = 1
    let uncertainStructure = false
    let uncertainty: ContextualSelectorMatch = 'match'

    for (let index = 0; index < siblings.length; index += 1) {
      if (!consumeOperation(budget)) {
        return 'unsupported'
      }

      if (index === targetIndex) {
        continue
      }

      if (test.constraint.kind === 'position') {
        if (
          (test.constraint.direction === 'forward' && index > targetIndex) ||
          (test.constraint.direction === 'reverse' && index < targetIndex)
        ) {
          continue
        }
      }

      const sibling = siblings[index]

      if (!sibling) {
        return 'unsupported'
      }

      if (budget.mode === 'document' && sibling.structure === 'template') {
        uncertainStructure = true
        uncertainty = 'unsupported'
        continue
      }

      const result = membership(sibling)

      if (result === 'match') {
        if (test.constraint.kind === 'only') {
          return 'no-match'
        }

        minimum += 1
        maximum += 1
      } else if (result !== 'no-match') {
        maximum += 1
        uncertainty = combineRequiredMatches(uncertainty, result)
      }
    }

    if (uncertainStructure) {
      return 'unsupported'
    }

    if (test.constraint.kind === 'only') {
      return combineRequiredMatches(targetMembership, uncertainty)
    }

    const applicability = evaluateSelectorPositionRange(
      minimum,
      maximum,
      test.constraint.a,
      test.constraint.b,
    )

    switch (applicability) {
      case 'none':
        return 'no-match'
      case 'all':
        return targetMembership
      case 'some':
        return combineRequiredMatches(targetMembership, uncertainty)
      case undefined:
        return 'unsupported'
    }
  }

  function evaluateRelationship(
    step: number,
    currentPath: readonly MarkupElement[],
    element: MarkupElement,
    combinator: SelectorCompound['combinator'],
  ): ContextualSelectorMatch {
    const completeDocument =
      budget.mode === 'document' || isEstablishedContextualDocumentPath(currentPath)

    const ancestors = currentPath.slice(0, -1)

    switch (combinator) {
      case 'child': {
        const parent = ancestors.at(-1)

        if (
          !completeDocument &&
          (!parent || evaluateMarkupParent(parent, element) !== 'established')
        ) {
          return 'uncertain'
        }

        return parent ? evaluate(step - 1, ancestors) : 'no-match'
      }

      case 'descendant': {
        let result: ContextualSelectorMatch = completeDocument ? 'no-match' : 'uncertain'

        for (let length = ancestors.length; length > 0; length -= 1) {
          if (!completeDocument) {
            const parent = currentPath[length - 1]
            const child = currentPath[length]

            if (!parent || !child || evaluateMarkupParent(parent, child) !== 'established') {
              break
            }
          }

          result = combineAlternativeMatches(result, evaluate(step - 1, ancestors.slice(0, length)))

          if (result === 'match') {
            return result
          }
        }

        return result
      }

      case 'adjacent-sibling':
      case 'subsequent-sibling': {
        const parent = ancestors.at(-1)

        if (!parent) {
          return completeDocument ? 'no-match' : 'uncertain'
        }

        if (
          !completeDocument &&
          (evaluateMarkupParent(parent, element) !== 'established' ||
            evaluateMarkupSiblingSequence(parent) !== 'established')
        ) {
          return 'uncertain'
        }

        if (
          budget.mode === 'contextual' &&
          completeDocument &&
          hasUncertainDocumentChildren(parent)
        ) {
          return 'uncertain'
        }

        const preceding = getPrecedingSiblings(parent, element)

        if (preceding === undefined) {
          return 'unsupported'
        }

        const candidates = combinator === 'adjacent-sibling' ? preceding.slice(-1) : preceding

        let result: ContextualSelectorMatch = 'no-match'

        for (const sibling of candidates) {
          result = combineAlternativeMatches(result, evaluate(step - 1, [...ancestors, sibling]))

          if (result === 'match') {
            return result
          }
        }

        return result
      }

      case null:
        return 'unsupported'
    }
  }

  return evaluate(pattern.length - 1, path)
}

/**
 * Matches a supported selector against a standards-mode HTML path.
 *
 * Supply the document element first and the inspected element last.
 * Hover remains conditional even when every static constraint matches.
 */
export function matchSelectorPattern(
  pattern: readonly SelectorCompound[] | undefined,
  path: readonly MarkupElement[],
): SelectorMatch {
  const budget: EvaluationBudget = {
    remaining: maxEvaluationOperations,
    mode: 'document',
  }

  const result = evaluatePattern(pattern, path, 0, budget)

  return budget.remaining === 0 || result === 'uncertain' ? 'unsupported' : result
}

/**
 * Evaluates selector constraints using normalized markup evidence.
 *
 * A match describes selector constraints, not established element
 * presence, stylesheet applicability, or runtime cascade priority.
 */
export function matchContextualSelectorPattern(
  pattern: readonly SelectorCompound[] | undefined,
  path: readonly MarkupElement[],
): ContextualSelectorMatch {
  const budget: EvaluationBudget = {
    remaining: maxEvaluationOperations,
    mode: 'contextual',
  }

  const result = evaluatePattern(pattern, path, 0, budget)

  return budget.remaining === 0 ? 'unsupported' : result
}

function evaluatePattern(
  pattern: readonly SelectorCompound[] | undefined,
  path: readonly MarkupElement[],
  depth: number,
  budget: EvaluationBudget,
): ContextualSelectorMatch {
  if (
    !pattern?.length ||
    pattern.length > maxSelectorCompounds ||
    new Set(path).size !== path.length ||
    path.length === 0 ||
    (budget.mode === 'document' && !isSupportedDocumentPath(path)) ||
    pattern.some(
      ({ combinator, tests }, index) =>
        tests.length === 0 ||
        (combinator === null) !== (index === 0) ||
        (budget.mode === 'document' &&
          tests.some((test) => test.kind === 'attribute') &&
          path.some((element) => (element.dynamicAttributes?.length ?? 0) > 0)),
    )
  ) {
    return 'unsupported'
  }

  const requiresSiblingEvidence = pattern.some(
    ({ combinator }) => combinator === 'adjacent-sibling' || combinator === 'subsequent-sibling',
  )

  return evaluateSelectorPattern(pattern, path, requiresSiblingEvidence, depth, budget)
}
