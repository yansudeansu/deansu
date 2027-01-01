import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyze(content: string, uri = 'file:///Example.jsx') {
  const document: SourceDocument = {
    uri,
    languageId: 'javascriptreact',
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result
}

describe('React component ownership', () => {
  it('associates authored elements with their declaring component', async () => {
    const result = await analyze(`
function Card() {
  return <section><h2 /><div><span /></div></section>
}
`)

    const [component] = result.componentDeclarations ?? []
    const [element] = result.elements ?? []

    expect(component?.name).toBe('Card')
    expect(component?.location).toBeDefined()

    expect(element?.component).toEqual(component?.location)
    expect(element?.children[0]?.component).toEqual(component?.location)
    expect(element?.children[1]?.component).toEqual(component?.location)
    expect(element?.children[1]?.children[0]?.component).toEqual(component?.location)
  })

  it('associates static, possible and unresolved class references with their owner', async () => {
    const result = await analyze(`
function Card({ active, styles }) {
  return (
    <section className="card">
      <span className={active ? 'active' : 'inactive'} />
      <div className={styles.content} />
    </section>
  )
}
`)

    const [component] = result.componentDeclarations ?? []

    expect(component?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
      { kind: 'unresolved', expression: 'styles.content' },
    ])

    for (const reference of result.classReferences) {
      expect(reference.component).toEqual(component?.location)
    }
  })

  it('associates inline style findings with their declaring component', async () => {
    const result = await analyze(`
const Card = ({ active }) => (
  <section style={{ color: 'red' }}>
    <span style={{ opacity: active ? 1 : 0 }} />
  </section>
)
`)

    const [component] = result.componentDeclarations ?? []
    const [element] = result.elements ?? []
    const styles = result.inlineStyles ?? []

    expect(component?.location).toBeDefined()
    expect(styles).toHaveLength(2)

    expect(styles[0]?.component).toEqual(component?.location)
    expect(styles[1]?.component).toEqual(component?.location)

    expect(styles[0]?.element).toEqual(element?.location)
    expect(styles[1]?.element).toEqual(element?.children[0]?.location)
  })

  it('associates authored component references with the referencing component', async () => {
    const result = await analyze(`
function App() {
  return <main><Card /><UI.Badge /></main>
}
`)

    const [component] = result.componentDeclarations ?? []
    const references = result.componentReferences ?? []

    expect(component?.name).toBe('App')
    expect(component?.location).toBeDefined()

    expect(references.map(({ name }) => name)).toEqual(['Card', 'UI.Badge'])

    for (const reference of references) {
      expect(reference.component).toEqual(component?.location)
    }
  })

  it('distinguishes multiple components within the same source document', async () => {
    const result = await analyze(`
const Header = () => <header className="header" style={{ color: 'red' }} />
const Footer = () => <footer className="footer" style={{ color: 'blue' }} />
`)

    const [header, footer] = result.componentDeclarations ?? []

    expect(header?.name).toBe('Header')
    expect(footer?.name).toBe('Footer')
    expect(header?.location).toBeDefined()
    expect(footer?.location).toBeDefined()
    expect(header?.location).not.toEqual(footer?.location)

    expect(result.elements?.map(({ component }) => component)).toEqual([
      header?.location,
      footer?.location,
    ])

    expect(result.classReferences.map(({ component }) => component)).toEqual([
      header?.location,
      footer?.location,
    ])

    expect(result.inlineStyles?.map(({ component }) => component)).toEqual([
      header?.location,
      footer?.location,
    ])
  })

  it('uses the nearest recognized component for nested declarations', async () => {
    const result = await analyze(`
function Outer() {
  const Inner = () => <span className="inner" />
  return <main className="outer"><Inner /></main>
}
`)

    const [outer, inner] = result.componentDeclarations ?? []

    expect(outer?.name).toBe('Outer')
    expect(inner?.name).toBe('Inner')
    expect(outer?.location).toBeDefined()
    expect(inner?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { name: 'inner', component: inner?.location },
      { name: 'outer', component: outer?.location },
    ])

    expect(result.elements).toMatchObject([
      { tagName: 'span', component: inner?.location },
      {
        tagName: 'main',
        component: outer?.location,
        children: [{ tagName: 'Inner', component: outer?.location }],
      },
    ])

    expect(result.componentReferences).toMatchObject([
      { name: 'Inner', component: outer?.location },
    ])
  })

  it('preserves ownership for anonymous default components', async () => {
    const result = await analyze('export default () => <main className="page" />')

    const [component] = result.componentDeclarations ?? []

    expect(component).not.toHaveProperty('name')
    expect(component?.location).toBeDefined()
    expect(result.elements?.[0]?.component).toEqual(component?.location)
    expect(result.classReferences[0]?.component).toEqual(component?.location)
  })

  it('preserves ownership across conditional return expressions', async () => {
    const result = await analyze(`
const Card = ({ active }) =>
  active ? <section className="active" /> : <aside className="inactive" />
`)

    const [component] = result.componentDeclarations ?? []

    expect(component?.location).toBeDefined()
    expect(result.elements).toHaveLength(2)
    expect(result.classReferences).toHaveLength(2)

    for (const element of result.elements ?? []) {
      expect(element.component).toEqual(component?.location)
    }

    for (const reference of result.classReferences) {
      expect(reference.component).toEqual(component?.location)
    }
  })

  it('distinguishes component ownership across source documents', async () => {
    const content = 'const Card = () => <section className="card" />'

    const first = await analyze(content, 'file:///First.jsx')
    const second = await analyze(content, 'file:///Second.jsx')

    expect(first.classReferences[0]?.component?.uri).toBe('file:///First.jsx')
    expect(second.classReferences[0]?.component?.uri).toBe('file:///Second.jsx')

    expect(first.classReferences[0]?.component).not.toEqual(second.classReferences[0]?.component)
  })
})

describe('React component return structural evidence', () => {
  it.each([
    'function Card() { return <section><span /></section> }',
    'const Card = () => <section><span /></section>',
    'const Card = () => { return <section><span /></section> }',
    'export default () => <section><span /></section>',
    'const Card = () => <section><><span /></></section>',
  ])('establishes straightforward component structure for %s', async (content) => {
    const result = await analyze(content)
    const element = result.elements?.[0]

    expect(element?.structuralEvidence).toEqual({
      presence: 'established',
      multiplicity: 'single',
      parent: 'unknown',
      children: 'established',
    })

    expect(element?.children[0]?.structuralEvidence).toEqual({
      presence: 'established',
      multiplicity: 'single',
      parent: 'established',
      children: 'established',
    })
  })

  it('preserves conditional component return alternatives', async () => {
    const result = await analyze('const Card = ({ active }) => active ? <section /> : <aside />')

    expect(result.elements).toHaveLength(2)

    for (const element of result.elements ?? []) {
      expect(element.structuralEvidence).toMatchObject({
        presence: 'conditional',
        multiplicity: 'single',
      })
    }
  })

  it('preserves conditional logical return expressions', async () => {
    const result = await analyze('const Card = ({ active }) => active && <section />')

    expect(result.elements?.[0]?.structuralEvidence).toMatchObject({
      presence: 'conditional',
      multiplicity: 'single',
    })
  })

  it('does not establish presence through an unrecognized callback', async () => {
    const result = await analyze(
      'const Card = () => <section>{items.map(() => <span />)}</section>',
    )

    const element = result.elements?.find(({ tagName }) => tagName === 'span')

    expect(element?.structuralEvidence).toMatchObject({
      presence: 'unknown',
      multiplicity: 'unknown',
    })
  })

  it('does not assume the outcome of preceding statements', async () => {
    const result = await analyze('function Card() { if (hidden) return null; return <section /> }')

    expect(result.elements?.[0]?.structuralEvidence?.presence).toBe('unknown')
  })

  it('preserves uncertainty for constructed JSX', async () => {
    const result = await analyze('const content = <section />')

    expect(result.elements?.[0]?.structuralEvidence?.presence).toBe('unknown')
  })

  it('preserves uncertainty across component children', async () => {
    const result = await analyze('const Card = () => <Wrapper><span /></Wrapper>')

    expect(result.elements?.[0]?.children[0]?.structuralEvidence).toMatchObject({
      presence: 'unknown',
      parent: 'unknown',
    })
  })
})

describe('React component ownership boundaries', () => {
  it('preserves unowned findings outside recognized components', async () => {
    const result = await analyze('const view = <Card className="card" style={{ color: "red" }} />')

    expect(result.componentDeclarations).toEqual([])
    expect(result.elements).toHaveLength(1)
    expect(result.classReferences).toHaveLength(1)
    expect(result.inlineStyles).toHaveLength(1)
    expect(result.componentReferences).toHaveLength(1)

    expect(result.elements?.[0]).not.toHaveProperty('component')
    expect(result.classReferences[0]).not.toHaveProperty('component')
    expect(result.inlineStyles?.[0]).not.toHaveProperty('component')
    expect(result.componentReferences?.[0]).not.toHaveProperty('component')
  })

  it('does not propagate ownership through callback boundaries', async () => {
    const result = await analyze(`
function List({ items }) {
  return (
    <ul className="list">
      {items.map(item => (
        <Row className="row" style={{ color: 'red' }} />
      ))}
    </ul>
  )
}
`)

    const [component] = result.componentDeclarations ?? []

    expect(component?.name).toBe('List')
    expect(component?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { name: 'list', component: component?.location },
      { name: 'row' },
    ])

    expect(result.classReferences[1]).not.toHaveProperty('component')
    expect(result.elements?.[1]?.tagName).toBe('Row')
    expect(result.elements?.[1]).not.toHaveProperty('component')

    expect(result.inlineStyles).toHaveLength(1)
    expect(result.inlineStyles?.[0]).not.toHaveProperty('component')

    expect(result.componentReferences).toHaveLength(1)
    expect(result.componentReferences?.[0]).not.toHaveProperty('component')
  })

  it('does not propagate ownership into unrecognized nested functions', async () => {
    const result = await analyze(`
function Card() {
  function helper() {
    return <span className="helper" />
  }

  return <section className="card" />
}
`)

    const [component] = result.componentDeclarations ?? []

    expect(result.componentDeclarations).toHaveLength(1)
    expect(component?.name).toBe('Card')
    expect(component?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { name: 'helper' },
      { name: 'card', component: component?.location },
    ])

    expect(result.classReferences[0]).not.toHaveProperty('component')
  })

  it('does not propagate ownership into component parameter defaults', async () => {
    const result = await analyze(`
function Card(icon = <Icon className="icon" />) {
  return <section className="card">{icon}</section>
}
`)

    const [component] = result.componentDeclarations ?? []

    expect(component?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { name: 'icon' },
      { name: 'card', component: component?.location },
    ])

    expect(result.classReferences[0]).not.toHaveProperty('component')
    expect(result.elements?.[0]).not.toHaveProperty('component')
    expect(result.componentReferences?.[0]).not.toHaveProperty('component')
  })

  it('limits class component ownership to the recognized render method', async () => {
    const result = await analyze(`
class Card extends React.Component {
  helper() {
    return <span className="helper" />
  }

  render() {
    return <section className="card" style={{ color: 'red' }} />
  }
}
`)

    const [component] = result.componentDeclarations ?? []

    expect(component?.name).toBe('Card')
    expect(component?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { name: 'helper' },
      { name: 'card', component: component?.location },
    ])

    expect(result.classReferences[0]).not.toHaveProperty('component')
    expect(result.elements?.[0]).not.toHaveProperty('component')
    expect(result.elements?.[1]?.component).toEqual(component?.location)
    expect(result.inlineStyles?.[0]?.component).toEqual(component?.location)
  })

  it('does not propagate ownership across nested class boundaries', async () => {
    const result = await analyze(`
function Card() {
  class Helper {
    view = <span className="helper" />
  }

  return <section className="card" />
}
`)

    const [component] = result.componentDeclarations ?? []

    expect(result.componentDeclarations).toHaveLength(1)
    expect(component?.location).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { name: 'helper' },
      { name: 'card', component: component?.location },
    ])

    expect(result.classReferences[0]).not.toHaveProperty('component')
    expect(result.elements?.[0]).not.toHaveProperty('component')
  })
})
