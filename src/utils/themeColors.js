export const SILVER = '#E6E6E6'
const GRAPHITE = '#303030'

export const THEME_COLORS = [
  { key: 'silver', color: SILVER },
  { key: 'dust', color: '#F5222D' },
  { key: 'volcano', color: '#FA541C' },
  { key: 'sunset', color: '#FAAD14' },
  { key: 'cyan', color: '#13C2C2' },
  { key: 'green', color: '#52C41A' },
  { key: 'daybreak', color: '#1890FF' },
  { key: 'geekblue', color: '#2F54EB' },
  { key: 'purple', color: '#722ED1' }
]

export const THEME_COLOR_STORAGE_KEY = 'qd-ui-primary-color'

export function normalizeThemeColor(value) {
  const color = String(value || '').trim().toUpperCase()
  return THEME_COLORS.some(option => option.color === color) ? color : SILVER
}

export function accentForeground(color) {
  const rgb = normalizeThemeColor(color).slice(1).match(/../g)
  const [red, green, blue] = rgb.map(channel => {
    const value = parseInt(channel, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722
  return luminance > 0.179 ? '#000000' : '#FFFFFF'
}

function luminance(color) {
  const channels = color.slice(1).match(/../g).map(channel => {
    const value = parseInt(channel, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

export function contrastRatio(first, second) {
  const a = luminance(first)
  const b = luminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

function readableShade(color, background, toward, minimum = 4.5) {
  const channels = color.slice(1).match(/../g).map(channel => parseInt(channel, 16))
  for (let step = 0; step <= 100; step += 1) {
    const shade = '#' + channels.map(channel => Math.round(channel + (toward - channel) * step / 100).toString(16).padStart(2, '0')).join('')
    if (contrastRatio(shade, background) >= minimum) return shade.toUpperCase()
  }
  return toward === 0 ? '#000000' : '#FFFFFF'
}

export function themeContrastColors(value, mode = 'light') {
  const color = normalizeThemeColor(value)
  if (color === SILVER) {
    const light = mode === 'light'
    const accent = light ? GRAPHITE : SILVER
    const onAccent = light ? '#FFFFFF' : '#0D0D0D'
    return { accent, onAccent, action: accent, onAction: onAccent, inkLight: GRAPHITE, inkDark: SILVER }
  }
  return {
    accent: color,
    onAccent: accentForeground(color),
    action: readableShade(color, '#FFFFFF', 0),
    onAction: '#FFFFFF',
    inkLight: readableShade(color, '#F7F9FC', 0, 5),
    inkDark: readableShade(color, '#1D1F22', 255, 5)
  }
}
