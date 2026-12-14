import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { pinia, useSettingsStore } from './stores'
import i18n from './locales'

import 'vant/lib/index.css'
import './styles/index.css'
import './styles/v2.css'
import './styles/account-pages.css'

import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { showToast } from 'vant'
import { parseOAuthReturnUrl } from '@/utils/oauthRedirect'

const app = createApp(App)

app.use(pinia)
app.use(i18n)

const settingsStore = useSettingsStore()
settingsStore.setTheme(settingsStore.theme)
settingsStore.setAccent(settingsStore.accent)
let startupLocale = settingsStore.locale
if (import.meta.env.DEV && typeof window !== 'undefined') {
  const previewParams = new URLSearchParams(window.location.search)
  if (previewParams.get('preview') === '1') {
    const previewLocale = previewParams.get('lang')
    if (previewLocale) startupLocale = previewLocale
  }
}
const exitRoutePaths = new Set(['/market', '/trading', '/ai', '/indicators/chart', '/profile', '/login'])
let lastBackPressedAt = 0

const syncStatusBar = async () => {
  if (!Capacitor.isNativePlatform()) return
  try {
    await StatusBar.setOverlaysWebView({ overlay: false })
    const dark = settingsStore.theme === 'dark'
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })
    await StatusBar.setBackgroundColor({ color: dark ? '#0b0b0b' : '#f4f6f8' })
  } catch (e) {
    console.warn('StatusBar not available:', e)
  }
}

settingsStore.$subscribe((_mutation, state) => {
  settingsStore.setTheme(state.theme)
  void syncStatusBar()
})

const consumeOAuthDeepLink = async (rawUrl) => {
  const parsed = parseOAuthReturnUrl(rawUrl)
  if (!parsed) return false
  try {
    await Browser.close()
  } catch (_) {
    /* already closed or not opened */
  }
  const q = {}
  if (parsed.oauth_token) q.oauth_token = parsed.oauth_token
  if (parsed.oauth_error) q.oauth_error = parsed.oauth_error
  router.replace({ path: '/login', query: q })
  return true
}

const initCapacitor = async () => {
  if (!Capacitor.isNativePlatform()) return

  await syncStatusBar()

  try {
    await SplashScreen.hide()
  } catch (e) {
    console.warn('SplashScreen not available:', e)
  }

  CapApp.addListener('backButton', () => {
    const currentPath = router.currentRoute.value.path
    if (!exitRoutePaths.has(currentPath)) {
      router.back()
      return
    }

    const now = Date.now()
    if (now - lastBackPressedAt < 1800) {
      CapApp.exitApp()
      return
    }

    lastBackPressedAt = now
    showToast(i18n.global.t('common.press_again_exit'))
  })

  CapApp.addListener('appUrlOpen', ({ url }) => {
    if (url) consumeOAuthDeepLink(url)
  })

  try {
    const launch = await CapApp.getLaunchUrl()
    if (launch?.url) await consumeOAuthDeepLink(launch.url)
  } catch (_) {
    /* no cold-start deep link */
  }
}

const LOCALE_STARTUP_TIMEOUT_MS = 2500

async function startApp () {
  let timer
  try {
    const ready = await Promise.race([
      settingsStore.setLocale(startupLocale, false).catch(() => false),
      new Promise(resolve => {
        timer = setTimeout(() => resolve(false), LOCALE_STARTUP_TIMEOUT_MS)
      })
    ])
    if (!ready) await settingsStore.setLocale('en-US', false)
  } finally {
    clearTimeout(timer)
  }
  app.use(router)
  window.addEventListener('storage', event => {
    if (event.storageArea === localStorage && (event.key === 'token' || event.key === null)) {
      window.location.reload()
    }
  })
  app.mount('#app')
  await router.isReady()
  await initCapacitor()
}

app.config.errorHandler = (err, vm, info) => {
  console.error('Global error:', err, info)
}

startApp().catch(error => app.config.errorHandler(error, null, 'startup'))
