if (
  typeof HTMLDialogElement.prototype.showModal !== 'function' ||
  typeof HTMLDialogElement.prototype.close !== 'function'
) {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      writable: true,
      value(this: HTMLDialogElement): void {
        this.open = true
      },
    },
    close: {
      configurable: true,
      writable: true,
      value(this: HTMLDialogElement): void {
        if (!this.open) {
          return
        }

        this.open = false
        this.dispatchEvent(new Event('close'))
      },
    },
  })
}
