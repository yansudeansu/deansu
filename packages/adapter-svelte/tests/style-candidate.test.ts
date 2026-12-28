import { describe, expect, it } from 'vitest'
import { findStyleCandidates, maskStyleCandidate } from '../src/style-candidate.js'

describe('findStyleCandidates', () => {
  it.each([
    ['<style>.card {}</style>', '.card {}'],
    ['<style lang="scss">$color: red;</style>', '$color: red;'],
    ['<style data-value="a>b">content</style>', 'content'],
    ["<style data-value='a>b'>content</style>", 'content'],
    ['<style\nlang="sass"\n>content</style >', 'content'],
    ['<style></style>', ''],
    ['<style data-value="<tag>">content</style>', 'content'],
  ])('identifies stylesheet content in %s', (content, expected) => {
    const candidates = findStyleCandidates(content)

    expect(candidates).toHaveLength(1)

    const candidate = candidates[0]

    if (!candidate) {
      throw new Error('Expected a stylesheet candidate')
    }

    expect(candidate.start).toBe(0)
    expect(candidate.end).toBe(content.length)
    expect(content.slice(candidate.contentStart, candidate.contentEnd)).toBe(expected)
  })

  it.each([
    '<stylesheet>content</stylesheet>',
    '<style />',
    '<style>content',
    '<style lang="custom',
    '<style <div>content</style>',
    '<style lang={language}>content</style>',
  ])('rejects unsupported or incomplete candidates: %s', (content) => {
    expect(findStyleCandidates(content)).toEqual([])
  })

  it('discovers multiple candidates without assuming component structure', () => {
    const content = '<!-- <style>fake</style> --><style>real</style>'

    expect(
      findStyleCandidates(content).map((candidate) =>
        content.slice(candidate.contentStart, candidate.contentEnd),
      ),
    ).toEqual(['fake', 'real'])
  })
})

describe('maskStyleCandidate', () => {
  it('preserves tag attributes, UTF-16 offsets, and line endings', () => {
    const content = '<style data-value="a>b">\r\n😀\nabc\r</style>'
    const candidate = findStyleCandidates(content)[0]

    if (!candidate) {
      throw new Error('Expected a stylesheet candidate')
    }

    const masked = maskStyleCandidate(content, candidate)

    expect(masked).toBe('<style data-value="a>b">\r\n  \n   \r</style>')
    expect(masked.length).toBe(content.length)
  })

  it('preserves empty stylesheet content', () => {
    const content = '<style></style>'
    const candidate = findStyleCandidates(content)[0]

    if (!candidate) {
      throw new Error('Expected a stylesheet candidate')
    }

    expect(maskStyleCandidate(content, candidate)).toBe(content)
  })
})
