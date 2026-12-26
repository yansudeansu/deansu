import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  vi.stubGlobal('__DEANSU_DEPLOYMENT_ENVIRONMENT__', 'production')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
})
