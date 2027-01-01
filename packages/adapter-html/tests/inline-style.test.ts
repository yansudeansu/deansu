import { describe, expect, it } from 'vitest'
import { htmlAdapter } from '../src/adapter.js'

async function analyze(content: string) {
  return htmlAdapter.analyze({
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  })
}

describe('HTML inline style discovery', () => {
  it('discovers authored inline declaration-list content', async () => {
    const content = '<div style="color: red; margin: 10px"></div>'
    const result = await analyze(content)
    const finding = result.inlineStyles?.[0]
    const location = finding?.content?.location

    expect(result.inlineStyles).toHaveLength(1)
    expect(finding?.entries).toEqual([])
    expect(finding?.content?.languageId).toBe('css')
    expect(location?.uri).toBe('file:///index.html')
    expect(content.slice(location?.range.start.offset, location?.range.end.offset)).toBe(
      'color: red; margin: 10px',
    )
    expect(finding?.content?.mappedContent).toBeUndefined()
  })

  it('preserves decoded entity content and source mapping', async () => {
    const result = await analyze('<div style="color: &#114;ed; content: &quot;a;b&quot;"></div>')
    const mapped = result.inlineStyles?.[0]?.content?.mappedContent

    expect(mapped?.value).toBe('color: red; content: "a;b"')
    expect(mapped?.ranges).toHaveLength(mapped?.value.length ?? 0)
    expect(mapped?.ranges[7]).toEqual({
      startOffset: 7,
      endOffset: 13,
    })
  })

  it('associates each style with its original element', async () => {
    const content = '<p style="color: red"></p><p style="color: blue"></p>'
    const result = await analyze(content)

    expect(
      result.inlineStyles?.map(({ element }) =>
        content.slice(element.range.start.offset, element.range.end.offset),
      ),
    ).toEqual(['<p style="color: red"></p>', '<p style="color: blue"></p>'])
  })

  it('retains authored inline styles inside inert templates', async () => {
    const result = await analyze('<template><p style="color: red"></p></template>')

    expect(result.inlineStyles).toHaveLength(1)
  })

  it.each(['<div style=""></div>', '<div style></div>', '<div style=" "></div>'])(
    'preserves empty authored style attributes: %s',
    async (content) => {
      const result = await analyze(content)

      expect(result.inlineStyles).toHaveLength(1)
      expect(result.inlineStyles?.[0]?.entries).toEqual([])
    },
  )

  it('distinguishes no inline styles from unavailable discovery', async () => {
    const result = await analyze('<p>Card</p>')

    expect(result.inlineStyles).toEqual([])
  })

  it('does not interpret similarly named attributes as inline CSS', async () => {
    const result = await analyze('<p data-style="color: red" stylesheet="color: blue"></p>')

    expect(result.inlineStyles).toEqual([])
  })

  it('discovers inline CSS on SVG elements', async () => {
    const result = await analyze('<svg><rect style="fill: red"></rect></svg>')

    expect(result.inlineStyles).toHaveLength(1)
    expect(result.inlineStyles?.[0]?.content?.languageId).toBe('css')
  })
})
