import { createRouter, createWebHistory } from 'vue-router'
import { assetStart } from '@/utils/assetStart'
import { useUserStore } from '@/stores'
import { t } from '@/locales'

const routes = [
  {
    path: '/run/share/:token',
    name: 'PublicRun',
    component: () => import('@/components/run-tools/PublicRun.vue'),
    meta: { titleKey: 'runTools.public', public: true }
  },
  {
    path: '/',
    redirect: assetStart
  },
  {
    path: '/portfolio',
    name: 'Portfolio',
    redirect: '/market'
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { titleKey: 'login.title', public: true }
  },
  {
    path: '/home',
    redirect: '/market'
  },
  {
    path: '/trading',
    name: 'Trading',
    component: () => import('@/views/v2/LiveOverview.vue'),
    meta: { titleKey: 'trading.title' }
  },
  {
    path: '/trading/strategy/:id',
    name: 'StrategyDetail',
    component: () => import('@/views/trading/StrategyDetail.vue'),
    meta: { titleKey: 'trading.strategy_detail' },
    children: [{
      path: 'review',
      name: 'StrategyReview',
      component: () => import('@/components/StrategyReviewAssistant.vue'),
      meta: { titleKey: 'reviewChat.title' }
    }]
  },
  {
    path: '/trading/create',
    name: 'StrategyCreate',
    component: () => import('@/views/trading/CreateStrategy.vue'),
    meta: { titleKey: 'script_strategy.title' }
  },
  {
    path: '/trading/create/configure',
    redirect: to => ({ path: '/trading/create', query: to.query })
  },
  {
    path: '/trading/create/script',
    redirect: to => ({ path: '/trading/create', query: to.query })
  },
  {
    path: '/ai',
    name: 'AiHub',
    component: () => import('@/views/v2/AiResearch.vue'),
    meta: { titleKey: 'ai_hub.title' }
  },
  {
    path: '/quick-trade',
    redirect: to => ({ path: '/indicators/chart', query: { ...to.query, trade: '1' } })
  },
  {
    path: '/ai-analysis',
    name: 'AiAnalysis',
    component: () => import('@/views/ai-analysis/index.vue'),
    meta: { titleKey: 'ai_analysis.title' }
  },
  {
    path: '/ai-analysis/history',
    name: 'AiAnalysisHistory',
    component: () => import('@/views/ai-analysis/History.vue'),
    meta: { titleKey: 'ai_analysis.history_title' }
  },
  {
    path: '/market',
    name: 'Market',
    component: () => import('@/views/asset-overview/index.vue'),
    meta: { titleKey: 'v2.nav.strategy' }
  },
  {
    path: '/market/all',
    name: 'MarketCatalog',
    component: () => import('@/views/market/index.vue'),
    meta: { titleKey: 'market.title' }
  },
  {
    path: '/market/indicator/:id',
    name: 'MarketIndicatorDetail',
    component: () => import('@/views/market/Detail.vue'),
    meta: { titleKey: 'market.title' }
  },
  {
    path: '/market/my-purchases',
    name: 'MyPurchases',
    component: () => import('@/views/market/MyPurchases.vue'),
    meta: { titleKey: 'market.my_purchases' }
  },
  {
    path: '/indicators/chart',
    name: 'IndicatorChart',
    component: () => import('@/views/indicator/Chart.vue'),
    meta: { titleKey: 'indicator_chart.title' }
  },
  {
    path: '/indicators/monitor',
    redirect: '/indicators/chart'
  },
  {
    path: '/universes',
    redirect: '/ai'
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('@/views/v2/ProfileHub.vue'),
    meta: { titleKey: 'profile.title' }
  },
  {
    path: '/profile/notifications',
    name: 'Notifications',
    component: () => import('@/views/profile/Notifications.vue'),
    meta: { titleKey: 'profile.notifications' }
  },
  {
    path: '/profile/server',
    redirect: '/profile'
  },
  {
    path: '/profile/local-models',
    name: 'LocalModels',
    component: () => import('@/views/profile/LocalModels.vue'),
    meta: { titleKey: 'local_models.localProvider' }
  },
  {
    path: '/profile/language',
    name: 'LanguageSetting',
    component: () => import('@/views/profile/Language.vue'),
    meta: { titleKey: 'profile.language' }
  },
  {
    path: '/profile/about',
    name: 'ProfileAbout',
    component: () => import('@/views/profile/About.vue'),
    meta: { titleKey: 'about.title' }
  },
  {
    path: '/profile/account',
    name: 'ProfileAccount',
    component: () => import('@/views/profile/Account.vue'),
    meta: { titleKey: 'profile.edit_profile' }
  },
  {
    path: '/profile/security',
    name: 'ProfileSecurity',
    component: () => import('@/views/profile/Security.vue'),
    meta: { titleKey: 'profile.change_password' }
  },
  {
    path: '/profile/mfa',
    name: 'ProfileMfa',
    component: () => import('@/views/profile/Mfa.vue'),
    meta: { titleKey: 'profile.mfa_manage' }
  },
  {
    path: '/profile/login-logs',
    name: 'ProfileLoginLogs',
    component: () => import('@/views/profile/LoginLogs.vue'),
    meta: { titleKey: 'profile.login_logs' }
  },
  {
    path: '/profile/referral',
    name: 'ProfileReferral',
    component: () => import('@/views/profile/Referral.vue'),
    meta: { titleKey: 'profile.referral' }
  },
  {
    path: '/profile/credits',
    name: 'ProfileCredits',
    component: () => import('@/views/profile/Credits.vue'),
      meta: { titleKey: 'v2.profile.pointsMember' }
  },
  {
    path: '/profile/notification-settings',
    name: 'ProfileNotificationSettings',
    component: () => import('@/views/profile/NotificationSettings.vue'),
    meta: { titleKey: 'profile.notif_settings' }
  },
  {
    path: '/profile/credentials',
    name: 'CredentialList',
    component: () => import('@/views/profile/Credentials.vue'),
    meta: { titleKey: 'credentials.title' }
  },
  {
    path: '/profile/credentials/:id(\\d+)',
    name: 'CredentialDetail',
    component: () => import('@/views/profile/CredentialDetail.vue'),
    meta: { titleKey: 'profile_detail.details' }
  },
  {
    path: '/profile/credentials/new',
    name: 'CredentialCreate',
    component: () => import('@/views/profile/CredentialForm.vue'),
    meta: { titleKey: 'credentials.add_title' }
  },
  {
    path: '/assets',
    redirect: '/market'
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/market'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const title = to.meta.titleKey ? t(to.meta.titleKey) : to.meta.title
  const appName = t('common.app_name')
  document.title = title ? `${title} | ${appName}` : appName

  const userStore = useUserStore()
  if (to.name === 'Login' && userStore.isLoggedIn) {
    const redirect = String(to.query.redirect || '')
    next(redirect.startsWith('/') && !redirect.startsWith('//') && redirect !== '/login' ? redirect : assetStart())
    return
  }
  if (!to.meta.public && !userStore.isLoggedIn) {
    next({ path: '/login', query: { redirect: to.fullPath } })
    return
  }

  next()
})

export default router
