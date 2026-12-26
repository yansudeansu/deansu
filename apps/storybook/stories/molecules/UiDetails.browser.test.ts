import '@deansu/ui/styles.css'
import { UiDetails } from '@deansu/ui'
import { expect, it, onTestFinished } from 'vitest'
import { userEvent } from 'vitest/browser'
import { createApp, h, ref } from 'vue'

it.each(['light', 'dark'])('toggles with Enter and Space in %s mode', async (theme) => {
  const root = document.createElement('div')
  const previous = document.documentElement.dataset.theme
  const open = ref(false)

  const app = createApp({
    render: () =>
      h(
        UiDetails,
        {
          summary: 'Project access',
          open: open.value,
          'onUpdate:open': (value: boolean) => {
            open.value = value
          },
        },
        {
          default: () => h('p', 'Only members can view drafts.'),
        },
      ),
  })

  // Keep the rendered component available for Vitest failure screenshots.
  onTestFinished(() => {
    app.unmount()
    root.remove()

    if (previous === undefined) {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = previous
    }
  })

  document.documentElement.dataset.theme = theme
  document.body.append(root)
  app.mount(root)

  const details = root.querySelector('details')
  const summary = root.querySelector('summary')
  const content = root.querySelector('p')

  if (!details || !summary || !content) {
    throw new Error('Missing details markup')
  }

  summary.focus()

  function check(expected: boolean) {
    expect(document.activeElement).toBe(summary)
    expect(details?.open).toBe(expected)
    expect(content?.checkVisibility({ visibilityProperty: true })).toBe(expected)
  }

  check(false)

  await userEvent.keyboard('{Enter}')
  await expect.poll(() => open.value).toBe(true)

  check(true)

  await userEvent.keyboard(' ')
  await expect.poll(() => open.value).toBe(false)

  check(false)
})
