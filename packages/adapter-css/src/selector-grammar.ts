import { fork, parse, type SyntaxConfig } from 'css-tree'

interface SelectorGrammarConfig extends SyntaxConfig {
  readonly pseudo?: Readonly<Record<string, unknown>>
}

export function createCssParser(selectorArgumentPseudos: readonly string[] = []): typeof parse {
  if (selectorArgumentPseudos.length === 0) {
    return parse
  }

  return fork((config: SelectorGrammarConfig) => {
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
      ...config,
      pseudo: {
        ...grammar,
        ...extensions,
      },
    }

    return extendedConfig
  }).parse
}
