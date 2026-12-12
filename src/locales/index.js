import { createI18n } from 'vue-i18n'
import { englishMessages, loadMessages } from './packs.js'
import {
  Locale as VantLocale
} from 'vant'
import vantEnUS from 'vant/es/locale/lang/en-US'
import vantZhCN from 'vant/es/locale/lang/zh-CN'
import vantZhTW from 'vant/es/locale/lang/zh-TW'
import vantJaJP from 'vant/es/locale/lang/ja-JP'
import vantKoKR from 'vant/es/locale/lang/ko-KR'

export const SUPPORTED_LOCALES = [
  { value: 'en-US', label: 'English' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'ja-JP', label: '日本語' },
  { value: 'ko-KR', label: '한국어' }
]

const STORAGE_KEY = 'locale'

const detectInitialLocale = () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved && SUPPORTED_LOCALES.some((l) => l.value === saved)) {
    return saved
  }
  return 'en-US'
}

export const initialLocale = detectInitialLocale()

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: 'en-US',
  fallbackLocale: 'en-US',
  messages: { 'en-US': englishMessages }
})

const applyVantLocale = (locale) => {
  if (locale === 'en-US') VantLocale.use('en-US', vantEnUS)
  else if (locale === 'zh-TW') VantLocale.use('zh-TW', vantZhTW)
  else if (locale === 'ja-JP') VantLocale.use('ja-JP', vantJaJP)
  else if (locale === 'ko-KR') VantLocale.use('ko-KR', vantKoKR)
  else VantLocale.use('zh-CN', vantZhCN)
}

let request = 0
applyVantLocale('en-US')
document.documentElement.setAttribute('lang', 'en-US')

export const setLocale = async (lang, persist = true) => {
  if (!SUPPORTED_LOCALES.some(item => item.value === lang)) return false
  const version = ++request
  if (!i18n.global.availableLocales.includes(lang)) {
    try {
      const pack = await loadMessages(lang)
      if (version !== request) return false
      i18n.global.setLocaleMessage(lang, pack)
    } catch (error) {
      if (version !== request) return false
      throw error
    }
  }
  i18n.global.locale.value = lang
  document.documentElement.setAttribute('lang', lang)
  applyVantLocale(lang)
  if (persist) localStorage.setItem(STORAGE_KEY, lang)
  return true
}

export const getLocale = () => i18n.global.locale.value

export const t = (key, params) => i18n.global.t(key, params)

export default i18n
