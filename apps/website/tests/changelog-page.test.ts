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

    expect(container.querySelector('h1')?.textContent?.trim()).toBe('Changelog')
    expect(container.textContent).toContain("Explore what's new in Deansu.")
    expect(container.textContent).toContain('No release notes are available.')
    expect(container.querySelectorAll('.release')).toHaveLength(0)
    expect(container.querySelector('nav')).toBeNull()
  })

  it('renders release titles, introductions, features and affected packages', async () => {
    releases.push({
      version: '0.2.0',
      title: 'Developer tools',
      introduction: 'Explore **developer tools**.',
      entries: [
        {
          title: 'Public website',
          source: '- Introduce **documentation search**.',
          packages: ['@deansu/ui', '@deansu/website'],
        },
        {
          title: 'Analysis engine improvements',
          source: 'Improve selector analysis.',
          packages: ['@deansu/core'],
        },
      ],
    })

    const container = await mountChangelogPage()
    const release = container.querySelector('.release')
    const entries = Array.from(container.querySelectorAll('.release__entry'))

    expect(release?.querySelector('h2')?.textContent?.trim()).toBe('v0.2.0 — Developer tools')
    expect(release?.querySelector('.release__introduction strong')?.textContent).toBe(
      'developer tools',
    )
    expect(entries).toHaveLength(2)

    expect(entries[0]?.querySelector('h3')?.textContent).toBe('Public website')
    expect(entries[0]?.querySelector('strong')?.textContent).toBe('documentation search')
    expect(entries[0]?.textContent).toContain('Affected packages')
    expect(
      Array.from(entries[0]?.querySelectorAll('.release__packages li') ?? []).map((packageItem) =>
        packageItem.textContent?.trim(),
      ),
    ).toEqual(['@deansu/ui', '@deansu/website'])

    expect(entries[1]?.querySelector('h3')?.textContent).toBe('Analysis engine improvements')
    expect(entries[1]?.textContent).toContain('Improve selector analysis.')
    expect(entries[1]?.querySelector('.release__packages li')?.textContent?.trim()).toBe(
      '@deansu/core',
    )

    expect(container.textContent).not.toContain('No release notes are available.')
  })

  it('omits empty introductions and affected-package lists', async () => {
    releases.push({
      version: '0.2.0',
      title: 'Developer tools',
      introduction: '',
      entries: [
        {
          title: 'Documentation',
          source: 'Improve documentation.',
          packages: [],
        },
      ],
    })

    const container = await mountChangelogPage()

    expect(container.querySelector('.release__introduction')).toBeNull()
    expect(container.querySelector('.release__packages-label')).toBeNull()
    expect(container.querySelector('.release__packages')).toBeNull()
    expect(container.textContent).toContain('Improve documentation.')
  })

  it('renders a release containing only an introduction', async () => {
    releases.push({
      version: '0.1.0',
      title: 'Analysis engine',
      introduction: 'Initial analysis engine.',
      entries: [],
    })

    const container = await mountChangelogPage()

    expect(container.querySelectorAll('.release')).toHaveLength(1)
    expect(container.querySelectorAll('.release__entry')).toHaveLength(0)
    expect(container.textContent).toContain('Initial analysis engine.')
  })

  it('renders multiple releases and preserves accessible release navigation', async () => {
    releases.push(
      {
        version: '0.2.0',
        title: 'Developer tools',
        introduction: 'Explore developer tools.',
        entries: [],
      },
      {
        version: '0.1.0',
        title: 'Analysis engine',
        introduction: 'Initial analysis engine.',
        entries: [],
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

    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'v0.2.0 — Developer tools',
      'v0.1.0 — Analysis engine',
    ])

    expect(links[0]?.getAttribute('aria-current')).toBe('location')
    expect(links[1]?.hasAttribute('aria-current')).toBe(false)

    const headings = Array.from(container.querySelectorAll<HTMLElement>('.release__version'))

    expect(headings.map((heading) => heading.id)).toEqual(['v0.2.0', 'v0.1.0'])

    links[1]?.click()

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(headings[1])
      expect(links[1]?.getAttribute('aria-current')).toBe('location')
      expect(links[0]?.hasAttribute('aria-current')).toBe(false)
    })

    expect(headings.map((heading) => heading.textContent?.trim())).toEqual([
      'v0.2.0 — Developer tools',
      'v0.1.0 — Analysis engine',
    ])

    expect(container.textContent).toContain('Explore developer tools.')
    expect(container.textContent).toContain('Initial analysis engine.')
  })

  it('provides unique heading anchors across releases and repeated entries', async () => {
    const entry = {
      title: 'Playground',
      source: '#### Configuration\n\n#### Configuration',
      packages: [],
    }

    releases.push(
      {
        version: '0.2.0',
        title: 'Developer tools',
        introduction: '#### Configuration',
        entries: [entry, entry],
      },
      {
        version: '0.1.0',
        title: 'Analysis engine',
        introduction: '',
        entries: [entry],
      },
    )

    const container = await mountChangelogPage()
    const headings = Array.from(
      container.querySelectorAll<HTMLElement>('.changelog .ui-heading-anchor'),
    )

    expect(headings.map((heading) => heading.id)).toEqual([
      'changelog',
      'v0.2.0',
      'v0.2.0--intro--configuration',
      'v0.2.0-playground',
      'v0.2.0-playground--configuration',
      'v0.2.0-playground--configuration-2',
      'v0.2.0-playground-2',
      'v0.2.0-playground-2--configuration',
      'v0.2.0-playground-2--configuration-2',
      'v0.1.0',
      'v0.1.0-playground',
      'v0.1.0-playground--configuration',
      'v0.1.0-playground--configuration-2',
    ])

    const target = container.querySelector<HTMLElement>('[id="v0.1.0-playground--configuration"]')
    const link = target?.querySelector<HTMLAnchorElement>('a')

    expect(link?.getAttribute('href')).toBe('/changelog#v0.1.0-playground--configuration')

    link?.click()

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(target)
      expect(container.querySelector('nav a[aria-current="location"]')?.getAttribute('href')).toBe(
        '/changelog#v0.1.0',
      )
    })
  })
})
