import '@deansu/ui/styles.css'
import { UiDialog } from '@deansu/ui'
import { expect, it, onTestFinished } from 'vitest'
import { userEvent } from 'vitest/browser'
import { createApp, h, ref } from 'vue'

it.each(['light', 'dark'])('dismisses with Escape and restores focus in %s mode', async (theme) => {
  const root = document.createElement('div')
  const previous = document.documentElement.dataset.theme
  const open = ref(false)

  const app = createApp({
    render: () =>
      h('div', [
        h(
          'button',
          {
            type: 'button',
            onClick: () => {
              open.value = true
            },
          },
          'Open dialog',
        ),
        h(
          UiDialog,
          {
            open: open.value,
            heading: 'Discard changes?',
            description: 'Unsaved changes will be lost.',
            'onUpdate:open': (value: boolean) => {
              open.value = value
            },
          },
          {
            actions: () =>
              h(
                'button',
                {
                  type: 'button',
                  onClick: () => {
                    open.value = false
                  },
                },
                'Cancel',
              ),
          },
        ),
      ]),
  })

  document.documentElement.dataset.theme = theme
  document.body.append(root)

  onTestFinished(() => {
    app.unmount()
    root.remove()

    if (previous === undefined) {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = previous
    }
  })

  app.mount(root)

  const trigger = root.querySelector('button')
  const dialog = root.querySelector('dialog')
  const cancel = dialog?.querySelector('button')

  if (!trigger || !dialog || !cancel) {
    throw new Error('Missing dialog markup')
  }

  expect(dialog.open).toBe(false)

  trigger.focus()

  await userEvent.keyboard('{Enter}')

  await expect.poll(() => dialog.open).toBe(true)

  expect(open.value).toBe(true)
  expect(document.activeElement).toBe(cancel)

  await userEvent.keyboard('{Escape}')

  await expect.poll(() => open.value).toBe(false)
  await expect.poll(() => dialog.open).toBe(false)
  await expect.poll(() => document.activeElement).toBe(trigger)
})
