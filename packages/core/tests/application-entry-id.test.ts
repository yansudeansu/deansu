import { describe, expect, it } from 'vitest'
import { remapApplicationEntryId } from '../src/project-applications.js'

const hostUri = 'file:///site/index.html'
const entryUri = 'file:///site/launch.tsx'
const renamedHostUri = 'file:///store/index.html'
const renamedEntryUri = 'file:///store/launch.tsx'

function identity(
  host: string | null = hostUri,
  entry = entryUri,
  start = 40,
  end = 80,
  framework = 'react',
  excerpt = 'createRoot(container).render(<App />)',
): string {
  return JSON.stringify([
    host === null ? null : ['document', null, host, 15, 21, '<html>'],
    ['bootstrap', framework, entry, start, end, excerpt],
  ])
}

describe('remapApplicationEntryId', () => {
  it('preserves an identity without URI changes', () => {
    const id = identity()

    expect(remapApplicationEntryId(id, new Map())).toBe(id)
  })

  it('remaps a standalone bootstrap URI', () => {
    expect(remapApplicationEntryId(identity(null), new Map([[entryUri, renamedEntryUri]]))).toBe(
      identity(null, renamedEntryUri),
    )
  })

  it('remaps both host and bootstrap URIs', () => {
    expect(
      remapApplicationEntryId(
        identity(),
        new Map([
          [hostUri, renamedHostUri],
          [entryUri, renamedEntryUri],
        ]),
      ),
    ).toBe(identity(renamedHostUri, renamedEntryUri))
  })

  it('preserves distinct operation boundaries and framework provenance', () => {
    const mapping = new Map([[entryUri, renamedEntryUri]])

    const first = remapApplicationEntryId(identity(), mapping)
    const second = remapApplicationEntryId(identity(hostUri, entryUri, 90, 130, 'vue'), mapping)

    expect(first).toBe(identity(hostUri, renamedEntryUri))
    expect(second).toBe(identity(hostUri, renamedEntryUri, 90, 130, 'vue'))
    expect(first).not.toBe(second)
  })

  it('preserves distinct authored excerpts across URI remapping', () => {
    const mapping = new Map([[entryUri, renamedEntryUri]])
    const first = identity(hostUri, entryUri, 40, 80, 'react', 'operation A')
    const second = identity(hostUri, entryUri, 40, 80, 'react', 'operation B')

    const remappedFirst = remapApplicationEntryId(first, mapping)
    const remappedSecond = remapApplicationEntryId(second, mapping)

    expect(remappedFirst).toBe(identity(hostUri, renamedEntryUri, 40, 80, 'react', 'operation A'))
    expect(remappedSecond).toBe(identity(hostUri, renamedEntryUri, 40, 80, 'react', 'operation B'))
    expect(remappedFirst).not.toBe(remappedSecond)
  })

  it('ignores unrelated URI changes', () => {
    const id = identity()

    expect(remapApplicationEntryId(id, new Map([['file:///other.ts', 'file:///renamed.ts']]))).toBe(
      id,
    )
  })

  it.each([
    'unknown-identity',
    'null',
    '[]',
    '[null, null]',
    '[null, ["bootstrap", "react", "file:///site/launch.tsx", 40, 80]]',
    '[null, ["bootstrap", "react", "file:///site/launch.tsx", 40, 80, null]]',
    '[null, ["bootstrap", null, 42, 0, 10]]',
  ])('does not infer a replacement for malformed identity %s', (id) => {
    expect(remapApplicationEntryId(id, new Map([[entryUri, renamedEntryUri]]))).toBe(id)
  })
})
