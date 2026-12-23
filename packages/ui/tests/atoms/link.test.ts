import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import { UiLink, type UiLinkProps } from '../../src/index.js'

interface LinkTestProps extends UiLinkProps {
  readonly target?: string
  readonly rel?: string
  readonly 'aria-label'?: string
}

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountLink(props: LinkTestProps, label = 'Documentation') {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiLink, props, { default: () => label }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const link = container.querySelector('a')

  if (!link) {
    throw new Error('Link was not rendered.')
  }

  return link
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiLink', () => {
  it('renders a native anchor with the default text variant', () => {
    const link = mountLink({ href: '/docs' })

    expect(link.textContent).toBe('Documentation')
    expect(link.getAttribute('href')).toBe('/docs')
    expect(link.classList.contains('ui-link--text')).toBe(true)
  })

  it('renders the primary variant without changing its semantics', () => {
    const link = mountLink(
      {
        href: 'https://github.com/yansudeansu/deansu',
        variant: 'primary',
      },
      'View on GitHub',
    )

    expect(link.textContent).toBe('View on GitHub')
    expect(link.getAttribute('href')).toBe('https://github.com/yansudeansu/deansu')
    expect(link.classList.contains('ui-link--primary')).toBe(true)
  })

  it('forwards native anchor and accessibility attributes', () => {
    const link = mountLink({
      href: 'https://deansu.jp',
      target: '_blank',
      rel: 'noopener noreferrer',
      'aria-label': 'Visit Deansu',
    })

    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noopener noreferrer')
    expect(link.getAttribute('aria-label')).toBe('Visit Deansu')
  })
})
