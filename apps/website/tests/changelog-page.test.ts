import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, type App as VueApplication } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { createWebsiteRouter } from '../src/router/index.js'
import type { ChangelogRelease } from '../src/content/changelog.js'
import ChangelogPage from '../src/pages/ChangelogPage.vue'

const { releases } = vi.hoisted(() => ({
  releases: [] as ChangelogRelease[],
}))

vi.mock('../src/content/changelog.js', () => ({
  changelog: releases,
}))

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

async function mountChangelogPage() {
  const container = document.createElement('div')
  const app = createApp(ChangelogPage)
  const router = createWebsiteRouter(createMemoryHistory())

  await router.push('/changelog')
  app.use(router)

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  return container
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  releases.splice(0)
})

describe('ChangelogPage', () => {
  it('displays an appropriate empty state when no releases are available', async () => {
    const container = await mountChangelogPage()

    expect(container.querySelector('h1')?.textContent).toBe('Changelog')
    expect(container.textContent).toContain('Release notes for Deansu packages.')
    expect(container.textContent).toContain('No release notes are available.')
    expect(container.querySelectorAll('.release')).toHaveLength(0)
    expect(container.querySelector('nav')).toBeNull()
  })

  it('renders release versions, categories, Markdown content and affected packages', async () => {
    releases.push({
      version: '0.2.0',
      entries: [
        {
          category: 'Minor Changes',
          source: '- Introduce **documentation search**.',
          packages: ['@deansu/ui', '@deansu/website'],
        },
        {
          category: 'Patch Changes',
          source: '- Improve selector analysis.',
          packages: ['@deansu/core'],
        },
      ],
    })

    const container = await mountChangelogPage()
    const release = container.querySelector('.release')
    const entries = Array.from(container.querySelectorAll('.release-entry'))

    expect(release?.querySelector('h2')?.textContent).toBe('v0.2.0')
    expect(entries).toHaveLength(2)

    expect(entries[0]?.querySelector('h3')?.textContent).toBe('Minor Changes')
    expect(entries[0]?.querySelector('strong')?.textContent).toBe('documentation search')
    expect(entries[0]?.textContent).toContain('Affected packages')
    expect(
      Array.from(entries[0]?.querySelectorAll('.affected-packages li') ?? []).map((packageItem) =>
        packageItem.textContent?.trim(),
      ),
    ).toEqual(['@deansu/ui', '@deansu/website'])

    expect(entries[1]?.querySelector('h3')?.textContent).toBe('Patch Changes')
    expect(entries[1]?.textContent).toContain('Improve selector analysis.')
    expect(entries[1]?.querySelector('.affected-packages li')?.textContent?.trim()).toBe(
      '@deansu/core',
    )

    expect(container.textContent).not.toContain('No release notes are available.')
  })

  it('renders multiple releases in their supplied order', async () => {
    releases.push(
      {
        version: '0.2.0',
        entries: [
          {
            category: 'Minor Changes',
            source: '- Developer tools.',
            packages: ['@deansu/cli'],
          },
        ],
      },
      {
        version: '0.1.0',
        entries: [
          {
            category: 'Minor Changes',
            source: '- Initial analysis engine.',
            packages: ['@deansu/core'],
          },
        ],
      },
    )

    const container = await mountChangelogPage()

    expect(container.querySelectorAll('.release')).toHaveLength(2)

    const links = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Changelog navigation"] a'),
    )

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/changelog#v0.2.0',
      '/changelog#v0.1.0',
    ])

    expect(links[0]?.getAttribute('aria-current')).toBe('location')
    expect(links[1]?.hasAttribute('aria-current')).toBe(false)

    const headings = Array.from(container.querySelectorAll<HTMLElement>('.release-version'))

    expect(headings.map((heading) => heading.id)).toEqual(['v0.2.0', 'v0.1.0'])

    links[1]?.click()

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(headings[1])
      expect(links[1]?.getAttribute('aria-current')).toBe('location')
      expect(links[0]?.hasAttribute('aria-current')).toBe(false)
    })
    expect(
      Array.from(container.querySelectorAll('.release-version')).map(
        (heading) => heading.textContent,
      ),
    ).toEqual(['v0.2.0', 'v0.1.0'])

    expect(container.textContent).toContain('Developer tools.')
    expect(container.textContent).toContain('Initial analysis engine.')
  })
})
