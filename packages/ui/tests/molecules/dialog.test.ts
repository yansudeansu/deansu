import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { UiDialog } from '../../src/index.js'

function mountDialog(
  options: {
    readonly open?: boolean
    readonly description?: string
    readonly acceptUpdates?: boolean
  } = {},
) {
  const container = document.createElement('div')
  const open = ref(options.open ?? false)
  const onUpdate = vi.fn<(value: boolean) => void>()

  const app = createApp({
    render: () =>
      h(
        UiDialog,
        {
          open: open.value,
          heading: 'Remove file?',
          ...(options.description !== undefined ? { description: options.description } : {}),
          'onUpdate:open': (value: boolean) => {
            onUpdate(value)

            if (options.acceptUpdates !== false) {
              open.value = value
            }
          },
        },
        {
          default: () => h('p', 'Review the affected file.'),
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
  })

  document.body.append(container)
  app.mount(container)

  let mounted = true

  function unmount(): void {
    if (!mounted) {
      return
    }

    mounted = false
    app.unmount()
    container.remove()
  }

  onTestFinished(unmount)

  const dialog = container.querySelector('dialog')

  if (!dialog) {
    throw new Error('Missing native dialog')
  }

  return { dialog, open, onUpdate, unmount }
}

describe('UiDialog', () => {
  it('starts closed and omits the optional description', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close')
    const { dialog, onUpdate } = mountDialog()

    expect(dialog.open).toBe(false)
    expect(dialog.hasAttribute('aria-describedby')).toBe(false)
    expect(dialog.querySelector('.ui-dialog-description')).toBeNull()
    expect(showModal).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('opens on mount and associates its accessible heading and description', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const { dialog, onUpdate } = mountDialog({
      open: true,
      description: 'This action cannot be undone.',
    })

    const heading = dialog.querySelector('h2')
    const description = dialog.querySelector('.ui-dialog-description')

    expect(dialog.open).toBe(true)
    expect(showModal).toHaveBeenCalledTimes(1)
    expect(heading?.textContent?.trim()).toBe('Remove file?')
    expect(heading?.id).toBeTruthy()
    expect(dialog.getAttribute('aria-labelledby')).toBe(heading?.id)
    expect(description?.textContent?.trim()).toBe('This action cannot be undone.')
    expect(description?.id).toBeTruthy()
    expect(dialog.getAttribute('aria-describedby')).toBe(description?.id)
    expect(dialog.textContent).toContain('Review the affected file.')
    expect(dialog.querySelector('.ui-dialog-actions button')?.textContent).toBe('Cancel')
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('synchronizes controlled opening and closing without requesting another update', async () => {
    const { dialog, open, onUpdate } = mountDialog()
    const showModal = vi.spyOn(dialog, 'showModal')
    const close = vi.spyOn(dialog, 'close')
    const onNativeClose = vi.fn()

    dialog.addEventListener('close', onNativeClose)

    open.value = true
    await nextTick()

    expect(dialog.open).toBe(true)
    expect(showModal).toHaveBeenCalledTimes(1)

    open.value = false
    await nextTick()

    expect(dialog.open).toBe(false)
    expect(close).toHaveBeenCalledTimes(1)

    await vi.waitFor(() => {
      expect(onNativeClose).toHaveBeenCalledTimes(1)
    })

    expect(onUpdate).not.toHaveBeenCalled()

    open.value = true
    await nextTick()

    expect(dialog.open).toBe(true)
    expect(showModal).toHaveBeenCalledTimes(2)
  })

  it('requests dismissal on a native cancel event and closes when the consumer agrees', async () => {
    const { dialog, open, onUpdate } = mountDialog({ open: true })
    const cancel = new Event('cancel', { cancelable: true })

    dialog.dispatchEvent(cancel)

    expect(cancel.defaultPrevented).toBe(true)
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(false)

    await nextTick()

    expect(open.value).toBe(false)
    expect(dialog.open).toBe(false)
  })

  it('remains open if the consumer declines the dismissal request', async () => {
    const { dialog, open, onUpdate } = mountDialog({
      open: true,
      acceptUpdates: false,
    })

    const cancel = new Event('cancel', { cancelable: true })

    dialog.dispatchEvent(cancel)
    await nextTick()

    expect(cancel.defaultPrevented).toBe(true)
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(false)
    expect(open.value).toBe(true)
    expect(dialog.open).toBe(true)
  })

  it('notifies the consumer when the native dialog closes independently', async () => {
    const { dialog, open, onUpdate } = mountDialog({ open: true })

    dialog.close()

    await vi.waitFor(() => {
      expect(onUpdate).toHaveBeenCalledExactlyOnceWith(false)
      expect(open.value).toBe(false)
    })

    expect(dialog.open).toBe(false)
  })

  it('closes the native dialog when unmounted while open', () => {
    const { dialog, unmount } = mountDialog({ open: true })
    const close = vi.spyOn(dialog, 'close')

    unmount()

    expect(close).toHaveBeenCalledTimes(1)
    expect(dialog.open).toBe(false)
    expect(dialog.isConnected).toBe(false)
  })

  it('does not request native closing when unmounted while already closed', () => {
    const { dialog, unmount } = mountDialog()
    const close = vi.spyOn(dialog, 'close')

    unmount()

    expect(close).not.toHaveBeenCalled()
    expect(dialog.isConnected).toBe(false)
  })
})
