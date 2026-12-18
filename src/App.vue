<template>
  <div class="app-container" :class="{ 'ivory-shell': isIvoryShell, 'home-workspace': route.path === '/market' }" :style="!showBottomNav ? {'--shell-tabbar-height':'var(--safe-area-bottom)'} : undefined">
    <main ref="main" class="app-main" :class="{ 'with-bottom-nav': showBottomNav }">
      <router-view v-slot="{ Component }">
        <component v-if="route.meta.public" :is="Component" />
        <keep-alive v-else-if="userStore.isLoggedIn" :key="userStore.sessionRevision" :include="['LiveOverviewV2', 'AiResearchV2', 'ProfileV2', 'IndicatorChart']">
          <component :is="Component" :key="route.matched[0]?.name === 'StrategyDetail' ? route.params.id : undefined" />
        </keep-alive>
      </router-view>
    </main>

    <nav v-if="showBottomNav" class="shell-tabbar" :aria-label="t('tabs.navigation')">
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        :class="['shell-tab', { active: isActive(item) }]"
        :aria-current="isActive(item) ? 'page' : undefined"
        @click="goTab(item)"
      >
        <span class="tab-icon">
          <ShellNavIcon :name="item.key" :active="isActive(item)" />
          <small v-if="item.key === 'profile' && unreadCount > 0">{{ unreadCount > 99 ? '99+' : unreadCount }}</small>
        </span>
        <span>{{ item.label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useNotificationStore, useSettingsStore, useUserStore } from '@/stores'
import ShellNavIcon from '@/components/ShellNavIcon.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const notificationStore = useNotificationStore()
const userStore = useUserStore()
const settingsStore = useSettingsStore()

const main = ref(null)
watch(() => route.fullPath, async (_, previous) => {
  if (route.path === '/market' && previous.split('?')[0] === route.path) return
  await nextTick()
  main.value?.scrollTo({ top: 0 })
})
const unreadCount = computed(() => notificationStore.unreadCount)
const showBottomNav = computed(() => !route.meta.public && ['/market','/trading','/ai','/indicators/chart','/profile'].includes(route.path))
const isIvoryShell = computed(() => !route.meta.public)

// Keep the CSS theme attribute aligned with the persisted Pinia state when a
// cached route is restored or the app resumes from the background.
watch(() => settingsStore.theme, (theme) => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (root.dataset.theme !== theme) root.dataset.theme = theme
  if (root.style.colorScheme !== theme) root.style.colorScheme = theme
}, { immediate: true })
const tabs = computed(() => [
  { key: 'strategy', label: t('v2.nav.strategy'), path: '/market' },
  { key: 'live', label: t('v2.nav.live'), path: '/trading' },
  { key: 'research', label: t('v2.nav.research'), path: '/ai' },
  { key: 'indicator', label: t('v2.nav.indicator'), path: '/indicators/chart' },
  { key: 'profile', label: t('v2.nav.profile'), path: '/profile' }
])

const isActive = (item) => {
  const current = route.path
  if (item.key === 'indicator') return current === '/indicators/chart'
  if (item.key === 'live') return current === '/trading' || current.startsWith('/trading/') || current === '/market/all' || current.startsWith('/market/indicator/')
  if (item.key === 'profile') return current === '/profile' || current.startsWith('/profile/')
  if (item.key === 'strategy') return current === '/market'
  return current === item.path
}

const goTab = (item) => {
  if (route.path === item.path) {
    if (item.path === '/market' || item.path === '/trading') main.value?.scrollTo({ top: 0 })
    return
  }
  router.push(item.path)
}
</script>

<style scoped>
.app-container {
  --shell-tabbar-height: calc(62px + var(--safe-area-bottom));
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  overflow: hidden;
}

.app-main {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  background: var(--bg);
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
}

.app-main.with-bottom-nav {
  padding-bottom: var(--shell-tabbar-height);
  scroll-padding-bottom: calc(var(--shell-tabbar-height) + 12px);
}

.app-container:has(.terminal-page.expanded) .shell-tabbar { display: none; }
.app-container:has(.terminal-page.expanded) .app-main { padding-bottom: 0; overflow: hidden; }

.shell-tabbar {
  position: fixed;
  z-index: 100;
  right: 0;
  bottom: 0;
  left: 0;
  height: var(--shell-tabbar-height);
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  padding: 6px 6px var(--safe-area-bottom);
  border-top: 1px solid var(--border-strong);
  background: var(--v2-surface);
  box-shadow: none;
}

.shell-tab {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 0;
  background: transparent;
  color: var(--text-3);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.tab-icon {
  position: relative;
  width: 30px;
  height: 27px;
  display: grid;
  place-items: center;
  border-radius: 0;
}

.shell-tab > span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
@media (max-width: 370px) { .shell-tab > span:last-child { font-size: 10px; } }
.shell-tab.active { color: var(--v2-brand-strong); }
.shell-tab.active .tab-icon { color: var(--v2-brand-strong); }
.tab-icon small {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 3px;
  border: 2px solid var(--bg-elevated);
  border-radius: 999px;
  background: var(--down);
  color: #fff;
  font-size: 9px;
  line-height: 1;
  font-weight: 600;
}
</style>

<style scoped>
.app-container {
  --shell-tabbar-height: calc(64px + var(--safe-area-bottom));
}

.shell-tabbar {
  padding: 4px 8px var(--safe-area-bottom);
  border-top-color: var(--v2-line);
  background: var(--v2-surface);
}

.shell-tab {
  position: relative;
  gap: 4px;
  color: var(--v2-soft);
  font-size: 11px;
  line-height: 16px;
  font-weight: 400;
  transition: color 160ms cubic-bezier(.22, 1, .36, 1);
}

.tab-icon {
  width: 28px;
  height: 28px;
}

.shell-tab.active { color: var(--v2-brand-strong); font-weight: 600; }
.shell-tab.active .tab-icon { color: var(--v2-brand-strong); }
.shell-tab:focus-visible { outline: 2px solid var(--v2-brand-strong); outline-offset: -4px; border-radius: 8px; }

@media (min-width: 560px) {
  .shell-tabbar {
    right: auto;
    left: 50%;
    width: 520px;
    border-right: 1px solid var(--v2-line);
    border-left: 1px solid var(--v2-line);
    transform: translateX(-50%);
  }
}

.app-container.ivory-shell,
.app-container.ivory-shell .app-main {
  background: var(--bg);
}

@media (min-width: 560px) {
  .app-container.ivory-shell .app-main { scrollbar-gutter: stable both-edges; }
}

.app-container.ivory-shell {
  --v2-bg: var(--bg);
  --v2-surface: var(--bg-elevated);
  --v2-surface-2: var(--bg-elevated-2);
  --v2-line: var(--border);
  --v2-text: var(--text);
  --v2-muted: var(--text-2);
  --v2-soft: var(--text-3);
  --v2-brand: var(--accent);
  --v2-brand-strong: var(--accent-ink);
  --v2-on-brand: var(--text-on-accent);
  --v2-green: var(--up);
  --v2-red: var(--down);
  --v2-orange: var(--warn);
}

.app-container.ivory-shell .shell-tabbar {
  border-top-color: var(--border);
  background: var(--bg);
}

.app-container.ivory-shell .shell-tab {
  color: var(--text-2);
}

.app-container.ivory-shell .shell-tab.active {
  color: var(--accent);
}

.app-container.ivory-shell .shell-tab.active .tab-icon {
  color: inherit;
}

html[data-accent='silver'] .app-container.ivory-shell .shell-tab.active .tab-icon {
  color: var(--text-on-action);
  isolation: isolate;
}

html[data-accent='silver'] .shell-tab.active .tab-icon::before {
  content: '';
  position: absolute;
  inset: -2px -9px;
  z-index: -1;
  border-radius: 14px;
  background: var(--action-color);
}

.shell-tab { font-size: 11px; gap: 4px; }
.shell-tab.active { font-weight: 650; }
.shell-tab .tab-icon { width: 24px; height: 24px; }
</style>
