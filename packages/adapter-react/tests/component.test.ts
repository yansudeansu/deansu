import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyzeComponents(
  content: string,
  languageId: SourceDocument['languageId'] = 'javascriptreact',
) {
  const document: SourceDocument = {
    uri: 'file:///Example',
    languageId,
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result.componentDeclarations ?? []
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('React function component declarations', () => {
  it.each([
    'function Card() { return <section /> }',
    'export function Card() { return <section /> }',
    'export default function Card() { return <section /> }',
    'const Card = () => <section />',
    'const Card = () => { return <section /> }',
    'const Card = function () { return <section /> }',
    'const Card = function Implementation() { return <section /> }',
  ])('recognizes a component declaration in %s', async (content) => {
    const declarations = await analyzeComponents(content)
    const [declaration] = declarations

    expect(declarations).toHaveLength(1)

    expect(declaration).toMatchObject({
      name: 'Card',
      evidence: {
        kind: 'inferred',
      },
    })

    expect(readText(content, declaration?.nameLocation)).toBe('Card')
    expect(declaration?.location.uri).toBe('file:///Example')

    expect(declaration?.evidence.locations.map((location) => readText(content, location))).toEqual([
      '<section />',
    ])
  })

  it.each([
    'export default function () { return <section /> }',
    'export default () => <section />',
    'export default (function () { return <section /> })',
  ])('recognizes an anonymous default component in %s', async (content) => {
    const declarations = await analyzeComponents(content)
    const [declaration] = declarations

    expect(declarations).toHaveLength(1)
    expect(declaration).not.toHaveProperty('name')
    expect(declaration).not.toHaveProperty('nameLocation')
    expect(declaration?.evidence.kind).toBe('inferred')

    expect(declaration?.evidence.locations.map((location) => readText(content, location))).toEqual([
      '<section />',
    ])
  })

  it('preserves the original function declaration range', async () => {
    const declarationText = 'function Card() { return <section /> }'
    const content = `export ${declarationText}`
    const [declaration] = await analyzeComponents(content)

    expect(readText(content, declaration?.location)).toBe(declarationText)
  })

  it('preserves the original variable declarator range', async () => {
    const declarationText = 'Card = () => <section />'
    const content = `export const ${declarationText}`
    const [declaration] = await analyzeComponents(content)

    expect(readText(content, declaration?.location)).toBe(declarationText)
  })

  it('discovers multiple components in authored declaration order', async () => {
    const content = `
function Header() { return <header /> }
const Content = () => <main />
const Footer = function () { return <footer /> }
`

    const declarations = await analyzeComponents(content)

    expect(declarations.map(({ name }) => name)).toEqual(['Header', 'Content', 'Footer'])

    expect(declarations.map(({ location }) => readText(content, location))).toEqual([
      'function Header() { return <header /> }',
      'Content = () => <main />',
      'Footer = function () { return <footer /> }',
    ])
  })

  it('recognizes nested component declarations independently', async () => {
    const content = `
function Outer() {
  function Inner() {
    return <span />
  }

  return <main><Inner /></main>
}
`

    const declarations = await analyzeComponents(content)

    expect(declarations.map(({ name }) => name)).toEqual(['Outer', 'Inner'])

    expect(
      declarations.map(({ evidence }) =>
        evidence.locations.map((location) => readText(content, location)),
      ),
    ).toEqual([['<main><Inner /></main>'], ['<span />']])
  })

  it('recognizes a typed TSX function component', async () => {
    const content = `
interface Props {
  title: string
}

const Card = ({ title }: Props) => <section>{title}</section>
`

    const declarations = await analyzeComponents(content, 'typescriptreact')

    expect(declarations).toHaveLength(1)
    expect(declarations[0]?.name).toBe('Card')
    expect(declarations[0]?.evidence.kind).toBe('inferred')
  })
})

describe('React component return evidence', () => {
  it.each([
    ['<section />', ['<section />']],
    ['<><section /><footer /></>', ['<><section /><footer /></>']],
    ['active ? <section /> : <aside />', ['<section />', '<aside />']],
    ['active && <section />', ['<section />']],
    ['active || <section />', ['<section />']],
    ['active ?? <section />', ['<section />']],
    ['[<section />, <footer />]', ['<section />', '<footer />']],
    ['(<section />)', ['<section />']],
  ] as const)('preserves JSX return evidence for %s', async (expression, expected) => {
    const content = `const Card = () => ${expression}`
    const declarations = await analyzeComponents(content)

    expect(declarations).toHaveLength(1)

    expect(
      declarations[0]?.evidence.locations.map((location) => readText(content, location)),
    ).toEqual(expected)
  })

  it.each(['(<section /> as unknown)', '(<section /> satisfies unknown)', '(<section />)!'])(
    'preserves return evidence through TypeScript syntax in %s',
    async (expression) => {
      const content = `const Card = () => ${expression}`
      const declarations = await analyzeComponents(content, 'typescriptreact')

      expect(declarations).toHaveLength(1)

      expect(
        declarations[0]?.evidence.locations.map((location) => readText(content, location)),
      ).toEqual(['<section />'])
    },
  )

  it('preserves evidence from separate return statements', async () => {
    const content = `
function Card(active) {
  if (active) {
    return <section />
  }

  return <aside />
}
`

    const declarations = await analyzeComponents(content)

    expect(declarations).toHaveLength(1)

    expect(
      declarations[0]?.evidence.locations.map((location) => readText(content, location)),
    ).toEqual(['<section />', '<aside />'])
  })

  it.each([
    'function Card() { return 42 }',
    'function Card() { const view = <section />; return view }',
    'function Card() { const view = <section />; return null }',
    'function helper() { return <section /> }',
    'const helper = () => <section />',
    'function* Card() { return <section /> }',
    'const Card = function* () { return <section /> }',
    'const Card = memo(() => <section />)',
    'const Card = () => render(<section />)',
    'const Card = () => items.map(() => <section />)',
    'const Card = () => (<section /> && null)',
    'const Card = () => (<section /> ? 1 : 0)',
    'const Card = () => ({ view: <section /> })',
    'function Card(view = <section />) { return null }',
    'const Card = <section />',
  ])('does not infer a component without supported return evidence in %s', async (content) => {
    expect(await analyzeComponents(content)).toEqual([])
  })
})

describe('React class component declarations', () => {
  it.each(['Component', 'PureComponent', 'React.Component', 'React.PureComponent'])(
    'recognizes a class extending %s with JSX render evidence',
    async (superclass) => {
      const content = `class Card extends ${superclass} { render() { return <section /> } }`
      const declarations = await analyzeComponents(content)
      const [declaration] = declarations

      expect(declarations).toHaveLength(1)

      expect(declaration).toMatchObject({
        name: 'Card',
        evidence: {
          kind: 'inferred',
          reason: 'Recognizable class component declaration with JSX render return evidence',
        },
      })

      expect(readText(content, declaration?.location)).toBe(content)
      expect(readText(content, declaration?.nameLocation)).toBe('Card')

      expect(
        declaration?.evidence.locations.map((location) => readText(content, location)),
      ).toEqual(['<section />'])
    },
  )

  it('recognizes class expressions assigned to component identifiers', async () => {
    const content =
      'const Card = class Implementation extends Component { render() { return <section /> } }'
    const declarations = await analyzeComponents(content)

    expect(declarations).toHaveLength(1)
    expect(declarations[0]?.name).toBe('Card')
    expect(readText(content, declarations[0]?.nameLocation)).toBe('Card')
    expect(readText(content, declarations[0]?.location)).toBe(content.slice(6))
  })

  it('recognizes anonymous default class components', async () => {
    const content =
      'export default class extends React.Component { render() { return <section /> } }'
    const declarations = await analyzeComponents(content)

    expect(declarations).toHaveLength(1)
    expect(declarations[0]).not.toHaveProperty('name')
    expect(declarations[0]).not.toHaveProperty('nameLocation')
    expect(declarations[0]?.evidence.kind).toBe('inferred')
  })

  it.each([
    'class Card { render() { return <section /> } }',
    'class Card extends Base { render() { return <section /> } }',
    'class Card extends Other.Component { render() { return <section /> } }',
    'class Card extends React["Component"] { render() { return <section /> } }',
    'class Card extends Component { render() { return null } }',
    'class Card extends Component { helper() { return <section /> } }',
    'class Card extends Component { static render() { return <section /> } }',
    'class Card extends Component { ["render"]() { return <section /> } }',
    'class Card extends Component { *render() { return <section /> } }',
    'class Card extends Component { get render() { return <section /> } }',
    'class Card extends Component { render = () => <section /> }',
    'class helper extends Component { render() { return <section /> } }',
  ])('does not infer an unsupported class component in %s', async (content) => {
    expect(await analyzeComponents(content)).toEqual([])
  })
})

describe('React named default-export component expressions', () => {
  it('preserves the name of a default-exported function expression', async () => {
    const content = 'export default (function Card() { return <section /> })'
    const declarations = await analyzeComponents(content)

    expect(declarations).toHaveLength(1)

    expect(declarations[0]).toMatchObject({
      name: 'Card',
      evidence: { kind: 'inferred' },
    })
  })

  it('preserves the name of a default-exported class expression', async () => {
    const content = `
export default (class Card extends React.Component {
  render() {
    return <section />
  }
})
`

    const declarations = await analyzeComponents(content)

    expect(declarations).toHaveLength(1)

    expect(declarations[0]).toMatchObject({
      name: 'Card',
      evidence: { kind: 'inferred' },
    })
  })
})

describe('React component evidence boundaries', () => {
  it('does not infer a component from JSX in a computed method name', async () => {
    const content = `
function Card() {
  const helper = {
    [<section />]() {
      return null
    },
  }

  return null
}
`

    expect(await analyzeComponents(content)).toEqual([])
  })

  it('does not infer an enclosing component from an object method return', async () => {
    const content = `
function Card() {
  const helper = {
    render() {
      return <section />
    },
  }

  return null
}
`

    expect(await analyzeComponents(content)).toEqual([])
  })

  it('does not infer an enclosing component from a private class method return', async () => {
    const content = `
function Card() {
  class Helper {
    #render() {
      return <section />
    }
  }

  return null
}
`

    expect(await analyzeComponents(content)).toEqual([])
  })
})
