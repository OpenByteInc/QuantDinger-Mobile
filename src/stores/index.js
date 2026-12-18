import { createPinia, defineStore } from 'pinia'
import { DEFAULT_THEME } from '@/config'
import { initialLocale, setLocale as applyLocale } from '@/locales'
import { normalizeThemeColor, themeContrastColors, THEME_COLOR_STORAGE_KEY, SILVER } from '@/utils/themeColors'

export const pinia = createPinia()

const normalizeTheme = (theme) => (theme === 'light' || theme === 'dark' ? theme : DEFAULT_THEME)

const readInitialTheme = () => {
  try {
    return normalizeTheme(window.localStorage.getItem('theme'))
  } catch {
    return DEFAULT_THEME
  }
}

const applyTheme = (theme) => {
  const nextTheme = normalizeTheme(theme)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = nextTheme
    document.documentElement.style.colorScheme = nextTheme
    const themeColor = document.querySelector('meta[name="theme-color"]')
    if (themeColor) themeColor.content = nextTheme === 'dark' ? '#0b0b0b' : '#ffffff'
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('theme', nextTheme)
    } catch {
      // Keep the in-memory theme when storage is unavailable.
    }
  }
  return nextTheme
}

function readInitialAccent() {
  try {
    return normalizeThemeColor(JSON.parse(window.localStorage.getItem(THEME_COLOR_STORAGE_KEY)))
  } catch {
    return normalizeThemeColor()
  }
}

function applyAccent(value, mode) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const palette = themeContrastColors(value, mode)
  if (value === SILVER) root.dataset.accent = 'silver'
  else delete root.dataset.accent
  root.style.setProperty('--pc-accent', palette.accent)
  root.style.setProperty('--pc-accent-text', palette.onAccent)
  root.style.setProperty('--pc-action', palette.action)
  root.style.setProperty('--pc-action-text', palette.onAction)
  root.style.setProperty('--pc-accent-ink-light', palette.inkLight)
  root.style.setProperty('--pc-accent-ink-dark', palette.inkDark)
}

const CRYPTO_EXCHANGE_IDS = new Set([
  'binance',
  'okx',
  'bitget',
  'bybit',
  'gate',
  'htx'
])

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    sessionRevision: 0,
    userInfo: null,
    isLoggedIn: !!localStorage.getItem('token')
  }),

  actions: {
    setToken(token) {
      if (this.token !== token) {
        this.sessionRevision++
        this.userInfo = null
        localStorage.removeItem('watchlist_active_symbol')
        localStorage.removeItem('watchlist_active_market')
        for (const store of [
          useStrategyStore, useCredentialsStore, useDashboardStore, useAiAnalysisStore,
          useMarketStore, useNotificationStore, useWatchlistStore, useQuickTradeStore
        ]) store().$reset()
      }
      this.token = token
      this.isLoggedIn = !!token
      if (token) {
        localStorage.setItem('token', token)
      } else {
        localStorage.removeItem('token')
      }
    },

    setUserInfo(info) {
      this.userInfo = info
    },

    logout() {
      this.setToken('')
    }
  }
})

export const useStrategyStore = defineStore('strategy', {
  state: () => ({
    strategies: [],
    loading: false
  }),

  getters: {
    statusCounts: (state) => {
      const counts = { running: 0, stopped: 0, error: 0, total: state.strategies.length }
      state.strategies.forEach((item) => {
        if (item.status === 'running') counts.running++
        else if (item.status === 'stopped') counts.stopped++
        else if (item.status === 'error') counts.error++
      })
      return counts
    },
    runningStrategies: (state) => state.strategies.filter((item) => item.status === 'running'),
    alertStrategies: (state) => state.strategies.filter((item) => item.status === 'error'),
    stoppedStrategies: (state) => state.strategies.filter((item) => item.status === 'stopped')
  },

  actions: {
    setStrategies(list) {
      this.strategies = Array.isArray(list) ? list : []
    },

    updateStrategy(id, patch) {
      const target = this.strategies.find((item) => item.id === id)
      if (target) {
        Object.assign(target, patch)
      }
    },

    setLoading(val) {
      this.loading = val
    }
  }
})

export const useCredentialsStore = defineStore('credentials', {
  state: () => ({
    items: [],
    egressIp: null,
    loading: false
  }),

  getters: {
    hasCredentials: (state) => state.items.length > 0,
    cryptoItems: (state) => state.items.filter((item) => (
      CRYPTO_EXCHANGE_IDS.has(String(item.exchange_id || '').trim().toLowerCase())
    ))
  },

  actions: {
    setItems(list) {
      this.items = Array.isArray(list) ? list : []
    },

    setEgressIp(data) {
      this.egressIp = data || null
    },

    setLoading(val) {
      this.loading = val
    }
  }
})

export const useDashboardStore = defineStore('dashboard', {
  state: () => ({
    summary: null,
    loading: false
  }),

  getters: {
    totalAssets: (state) => Number(state.summary?.total_equity || 0),
    totalPnl: (state) => Number(state.summary?.total_pnl || 0),
    realizedPnl: (state) => Number(state.summary?.total_realized_pnl || 0),
    unrealizedPnl: (state) => Number(state.summary?.total_unrealized_pnl || 0),
    positions: (state) => Array.isArray(state.summary?.current_positions) ? state.summary.current_positions : [],
    recentTrades: (state) => Array.isArray(state.summary?.recent_trades) ? state.summary.recent_trades : [],
    performance: (state) => (state.summary?.performance && typeof state.summary.performance === 'object') ? state.summary.performance : {},
    winRate: (state) => Number(state.summary?.performance?.win_rate || 0),
    totalTrades: (state) => Number(state.summary?.performance?.total_trades || 0),
    profitFactor: (state) => Number(state.summary?.performance?.profit_factor || 0),
    maxDrawdownPct: (state) => Number(state.summary?.performance?.max_drawdown_pct || 0),
    dailyPnlChart: (state) => Array.isArray(state.summary?.daily_pnl_chart) ? state.summary.daily_pnl_chart : [],
    todayPnl: (state) => {
      const list = Array.isArray(state.summary?.daily_pnl_chart) ? state.summary.daily_pnl_chart : []
      if (!list.length) return 0
      const today = new Date()
      const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      const found = list.find((d) => d.date === key)
      return Number(found?.profit || 0)
    },
    aiStrategyCount: (state) => Number(state.summary?.ai_strategy_count || 0),
    indicatorStrategyCount: (state) => Number(state.summary?.indicator_strategy_count || 0)
  },

  actions: {
    setSummary(data) {
      this.summary = data
    },

    setLoading(val) {
      this.loading = val
    }
  }
})

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    locale: initialLocale,
    theme: readInitialTheme(),
    accent: readInitialAccent()
  }),

  actions: {
    async setLocale(locale, persist = true) {
      if (!await applyLocale(locale, persist)) return false
      this.locale = locale
      return true
    },

    setTheme(theme) {
      this.theme = applyTheme(theme)
      applyAccent(this.accent, this.theme)
    },

    setAccent(value) {
      this.accent = normalizeThemeColor(value)
      applyAccent(this.accent, this.theme)
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(THEME_COLOR_STORAGE_KEY, JSON.stringify(this.accent))
        } catch {
          // The current theme still applies when storage is unavailable.
        }
      }
    },

    toggleTheme() {
      this.setTheme(this.theme === 'dark' ? 'light' : 'dark')
    }
  }
})

export const useAiAnalysisStore = defineStore('aiAnalysis', {
  state: () => ({
    history: [],
    total: 0,
    loading: false,
    lastResult: null
  }),

  actions: {
    setHistory(payload) {
      this.history = Array.isArray(payload?.list) ? payload.list : []
      this.total = Number(payload?.total || 0)
    },
    setLastResult(result) {
      this.lastResult = result || null
    },
    setLoading(val) {
      this.loading = val
    }
  }
})

export const useMarketStore = defineStore('market', {
  state: () => ({
    items: [],
    total: 0,
    loading: false,
    purchases: []
  }),

  actions: {
    setItems(list, total = 0) {
      this.items = Array.isArray(list) ? list : []
      this.total = Number(total || this.items.length)
    },
    setPurchases(list) {
      this.purchases = Array.isArray(list) ? list : []
    },
    setLoading(val) {
      this.loading = val
    }
  }
})

export const useNotificationStore = defineStore('notification', {
  state: () => ({
    notifications: [],
    unreadCount: 0
  }),

  actions: {
    setNotifications(list) {
      this.notifications = Array.isArray(list) ? list : []
      this.unreadCount = this.notifications.filter((item) => !item.is_read && !item.read).length
    },

    setUnreadCount(count) {
      this.unreadCount = Number(count || 0)
    },

    markAsRead(id) {
      const notification = this.notifications.find((item) => item.id === id)
      if (notification && !notification.is_read && !notification.read) {
        notification.is_read = 1
        notification.read = true
        this.unreadCount = Math.max(0, this.unreadCount - 1)
      }
    },

    markAllAsRead() {
      this.notifications.forEach((item) => {
        item.is_read = 1
        item.read = true
      })
      this.unreadCount = 0
    }
  }
})

export const useWatchlistStore = defineStore('watchlist', {
  state: () => ({
    items: [],
    activeSymbol: localStorage.getItem('watchlist_active_symbol') || '',
    activeMarket: localStorage.getItem('watchlist_active_market') || 'Crypto',
    loading: false
  }),

  getters: {
    cryptoItems: (state) => state.items.filter((i) => (i.market || '').toLowerCase() === 'crypto'),
    activeItem: (state) => state.items.find((i) => i.symbol === state.activeSymbol) || null
  },

  actions: {
    setItems(list) {
      this.items = Array.isArray(list) ? list : []
      if (!this.activeSymbol && this.items.length > 0) {
        const first = this.items.find((i) => (i.market || '').toLowerCase() === 'crypto') || this.items[0]
        if (first) {
          this.activeSymbol = first.symbol
          this.activeMarket = first.market || 'Crypto'
          localStorage.setItem('watchlist_active_symbol', this.activeSymbol)
          localStorage.setItem('watchlist_active_market', this.activeMarket)
        }
      }
    },

    setActive(symbol, market) {
      this.activeSymbol = symbol || ''
      if (market) this.activeMarket = market
      if (symbol) localStorage.setItem('watchlist_active_symbol', symbol)
      else localStorage.removeItem('watchlist_active_symbol')
      if (market) localStorage.setItem('watchlist_active_market', market)
    },

    setLoading(val) {
      this.loading = val
    }
  }
})

export const useQuickTradeStore = defineStore('quickTrade', {
  state: () => ({
    selectedCredentialId: null,
    marketType: ['spot', 'swap'].includes(localStorage.getItem('quick_trade_market_type'))
      ? localStorage.getItem('quick_trade_market_type')
      : 'swap',
    exchangeId: localStorage.getItem('quick_trade_exchange_id') || '',
    balance: null,
    positions: [],
    history: [],
    loading: false
  }),

  actions: {
    setSelectedCredential(id) {
      this.selectedCredentialId = id || null
    },
    setMarketType(type) {
      this.marketType = ['spot', 'swap'].includes(type) ? type : 'swap'
      localStorage.setItem('quick_trade_market_type', this.marketType)
    },
    setExchangeId(id) {
      this.exchangeId = String(id || '').trim().toLowerCase()
      if (this.exchangeId) localStorage.setItem('quick_trade_exchange_id', this.exchangeId)
      else localStorage.removeItem('quick_trade_exchange_id')
    },
    setBalance(data) {
      this.balance = data || null
    },
    setPositions(list) {
      this.positions = Array.isArray(list) ? list : []
    },
    setHistory(list) {
      this.history = Array.isArray(list) ? list : []
    },
    setLoading(value) {
      this.loading = Boolean(value)
    }
  }
})

export default pinia
