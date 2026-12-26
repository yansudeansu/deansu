import type { UiBadgeVariant } from '../atoms/badge/types.js'
import type { UiGraphTone } from './types.js'

export function getBadgeVariant(tone?: UiGraphTone): UiBadgeVariant {
  return tone === 'information' ? 'info' : (tone ?? 'neutral')
}
