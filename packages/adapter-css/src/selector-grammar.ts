import { fork, type parse, type SyntaxConfig } from 'css-tree'
import { extendNestingGrammar } from './nesting-grammar.js'

interface SelectorGrammarConfig extends SyntaxConfig {
  readonly pseudo?: Readonly<Record<string, unknown>>
}

function createConfiguredCssParser(selectorArgumentPseudos: readonly string[]): typeof parse {
  return fork((config: SelectorGrammarConfig) => {
    const nestingConfig = extendNestingGrammar(config)

    if (selectorArgumentPseudos.length === 0) {
      return nestingConfig
    }

    const grammar = config.pseudo

    if (!grammar || !grammar.is) {
      throw new Error('CSS selector-list grammar is unavailable')
    }

    const extensions = Object.fromEntries(
      selectorArgumentPseudos
        .map((name) => name.toLowerCase())
        .filter((name) => !Object.hasOwn(grammar, name))
        .map((name) => [name, grammar.is]),
    )

    const extendedConfig: SelectorGrammarConfig = {
      ...nestingConfig,
      pseudo: {
        ...grammar,
        ...extensions,
      },
    }

    return extendedConfig
  }).parse
}

export const defaultCssParser = createConfiguredCssParser([])

export function createCssParser(selectorArgumentPseudos: readonly string[] = []): typeof parse {
  return selectorArgumentPseudos.length === 0
    ? defaultCssParser
    : createConfiguredCssParser(selectorArgumentPseudos)
}
