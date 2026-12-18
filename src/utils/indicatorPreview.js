import http from '@/api'
import { createIndicatorPreviewDirective } from './indicatorPreviewDirective.mjs'

export default createIndicatorPreviewDirective((url, signal) => http.get(url, {
  responseType: 'blob', raw: true, suppressErrorToast: true, timeout: 10000, signal
}))
