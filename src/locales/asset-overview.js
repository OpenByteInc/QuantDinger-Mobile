import en from './asset-overview/en-US.js'
import zh from './asset-overview/zh-CN.js'
import tw from './asset-overview/zh-TW.js'
import ja from './asset-overview/ja-JP.js'
import ko from './asset-overview/ko-KR.js'

const assets = { 'en-US': en, 'zh-CN': zh, 'zh-TW': tw, 'ja-JP': ja, 'ko-KR': ko }

export function assetLabels (locale) {
  return assets[locale] || en
}
