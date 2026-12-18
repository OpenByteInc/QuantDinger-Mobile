const palette = {
  USStock: '#3078ff',
  Cash: '#049ef1',
  Crypto: '#784aff',
  contracts: '#ed476f',
  Fund: '#047d81',
  Forex: '#5361d7',
  Other: '#788498',
  HKStock: '#ff832a',
  CNStock: '#d63695',
  Futures: '#71b526'
}

export function categoryColor (type) {
  return Object.hasOwn(palette, type) ? palette[type] : palette.Other
}
