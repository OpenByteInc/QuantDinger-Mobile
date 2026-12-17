import { color as chartColor } from 'echarts/core'

export function trendArea (color) {
  return {
    color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [
      { offset: 0, color: chartColor.modifyAlpha(color, 0.2) },
      { offset: 1, color: chartColor.modifyAlpha(color, 0) }
    ] }
  }
}

export function trendTooltip (style) {
  return {
    trigger: 'axis', confine: true, renderMode: 'richText',
    shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, shadowColor: 'transparent',
    backgroundColor: style.getPropertyValue('--v2-surface').trim(),
    borderColor: style.getPropertyValue('--v2-line').trim(),
    textStyle: { color: style.getPropertyValue('--v2-text').trim() }
  }
}
