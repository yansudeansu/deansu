import '@deansu/ui/styles.css'
import { UiCollapsible, UiText } from '@deansu/ui'
import { expect, it, onTestFinished } from 'vitest'
import { userEvent } from 'vitest/browser'
import { createApp, h, ref } from 'vue'

const cases = (['light', 'dark'] as const).flatMap((theme) =>
  (['default', 'compact'] as const).flatMap((variant) =>
    (['controlled', 'uncontrolled'] as const).map((mode) => ({
      theme,
      variant,
      mode,
    })),
  ),
)

it.each(cases)(
  'toggles with Enter and Space in $theme mode ($variant, $mode)',
  async ({ theme, variant, mode }) => {
    const root = document.createElement('div')
    const previous = document.documentElement.dataset.theme
    const open = ref(false)

    const app = createApp({
      render: () =>
        h(
          UiCollapsible,
          {
            summary: 'Project access',
            variant,
            indicatorPosition: variant === 'compact' ? 'end' : 'start',
            ...(mode === 'controlled'
              ? {
                  open: open.value,
                  'onUpdate:open': (value: boolean) => {
                    open.value = value
                  },
                }
              : {}),
          },
          {
            default: () =>
              h(
                UiText,
                { tone: 'secondary' },
                {
                  default: () => 'Only members can view drafts.',
                },
              ),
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
    const content = root.querySelector('.ui-collapsible__body .ui-text')

    if (!details || !summary || !content) {
      throw new Error('Missing collapsible markup')
    }

    summary.focus()

    async function check(expected: boolean) {
      await expect.poll(() => details?.open).toBe(expected)

      if (mode === 'controlled') {
        await expect.poll(() => open.value).toBe(expected)
      }

      expect(document.activeElement).toBe(summary)
      expect(content?.checkVisibility({ visibilityProperty: true })).toBe(expected)
    }

    await check(false)

    await userEvent.keyboard('{Enter}')
    await check(true)

    await userEvent.keyboard(' ')
    await check(false)
  },
)
