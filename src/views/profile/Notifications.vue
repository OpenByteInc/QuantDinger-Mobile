<template>
  <div class="notifications-page account-page">
    <van-nav-bar fixed placeholder safe-area-inset-top
      :title="$t('notifications.title')"
      left-arrow
      :border="false"
      @click-left="$router.back()"
    >
      <template #right>
        <button v-if="notifications.length" type="button" class="nav-link"
          :disabled="loading || markingAllRead || !notificationStore.unreadCount"
          :aria-busy="markingAllRead" @click="markAllRead">
          {{ $t('notifications.mark_all_read') }}
        </button>
      </template>
    </van-nav-bar>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="notification-filters" role="tablist" :aria-label="$t('notifications.category_filter')">
        <button
          v-for="filter in categoryFilters"
          :key="filter.value"
          :id="`notification-tab-${filter.value}`"
          type="button"
          role="tab"
          aria-controls="notification-results"
          :aria-selected="activeCategory === filter.value"
          :tabindex="activeCategory === filter.value ? 0 : -1"
          :class="{ active: activeCategory === filter.value }"
          @click="activeCategory = filter.value"
          @keydown="onCategoryKeydown($event, filter.value)"
        >
          <span>{{ filter.label }}</span>
          <small>{{ filter.count }}</small>
        </button>
      </div>
      <div ref="listStart" class="notification-count">
        <span>{{ $t('profile_detail.notificationLimit', { count: notifications.length }) }}</span>
        <span v-if="filteredUnreadCount" class="unread-count">{{ $t('profile_detail.notificationUnread', { count: filteredUnreadCount }) }}</span>
      </div>
      <van-button v-if="loadFailed" class="notification-retry" block @click="loadNotifications">{{ $t('audit.loadFailed') }}</van-button>
      <div id="notification-results" class="notification-list" role="tabpanel"
        :aria-labelledby="`notification-tab-${activeCategory}`" :aria-busy="loading">
        <van-loading v-if="loading && !notifications.length" class="notification-loading" vertical>
          {{ $t('common.loading') }}
        </van-loading>
        <button
          v-for="item in displayedNotifications"
          :key="item.id"
          type="button"
          :class="['notification-item', { unread: !item.is_read && !item.read }]"
          @click="openNotification(item)"
        >
          <div class="icon-wrapper" :class="getType(item)" aria-hidden="true">
            <van-icon :name="getIcon(item)" />
          </div>
          <div class="content">
            <div class="header">
              <span v-if="!item.is_read && !item.read" class="unread-dot">
                <span class="notification-sr-only">{{ $t('notifications.unread') }}</span>
              </span>
              <span class="title">{{ getTitle(item) }}</span>
            </div>
            <p class="message">
              {{ getMessage(item) }}
            </p>
            <div class="meta">
              <span class="category-label" :class="getType(item)">{{ $t('notifications.category_' + getType(item)) }}</span>
              <span v-if="item.strategy_id" class="strategy-reference">
                {{ $t('notifications.strategy') }} #{{ item.strategy_id }}
              </span>
              <span class="time" :title="fullTime(item.created_at)">{{ formatTime(item.created_at) }}</span>
            </div>
          </div>
        </button>

        <van-empty
          v-if="!loading && !loadFailed && displayedNotifications.length === 0"
          :description="$t('notifications.empty')" image-size="56"
        />
      </div>
      <div v-if="filteredNotifications.length" class="notification-pagination">
        <AppPagination v-if="pageCount > 1" v-model="currentPage"
          :total-items="filteredNotifications.length" :items-per-page="pageSize"
          :disabled="loading" @change="onPageChange" />
        <p role="status">{{ $t('profile_detail.notificationRange', {
          start: (currentPage - 1) * pageSize + 1,
          end: Math.min(currentPage * pageSize, filteredNotifications.length),
          total: filteredNotifications.length
        }) }}</p>
      </div>
    </van-pull-refresh>

    <van-popup
      v-model:show="showDetail"
      position="bottom"
      round
      closeable
      class="notification-detail-popup"
    >
      <div v-if="selectedNotification" class="detail-panel">
        <div class="detail-type">
          <span class="detail-icon" :class="getType(selectedNotification)">
            <van-icon :name="getIcon(selectedNotification)" />
          </span>
          <span>{{ fullTime(selectedNotification.created_at) }}</span>
        </div>
        <h2 class="detail-title">{{ getTitle(selectedNotification) }}</h2>
        <div class="detail-meta">
          <van-tag v-if="selectedNotification.strategy_id" size="small" plain type="primary">
            {{ $t('notifications.strategy') }} #{{ selectedNotification.strategy_id }}
          </van-tag>
          <van-tag size="small" plain :type="getType(selectedNotification) === 'alert' ? 'danger' : 'success'">
            {{ $t('notifications.category_' + getType(selectedNotification)) }}
          </van-tag>
        </div>
        <div v-if="!detailFields(selectedNotification).length" class="detail-body">
          {{ getDetailMessage(selectedNotification) }}
        </div>
        <dl class="notification-fields"><div v-for="field in detailFields(selectedNotification)" :key="field.key"><dt>{{ $t('profile_detail.'+field.key) }}</dt><dd>{{ fieldValue(field) }}</dd></div></dl>
        <van-button
          v-if="selectedNotification.strategy_id"
          block
          type="primary"
          class="detail-action"
          @click="goToStrategy(selectedNotification.strategy_id)"
        >
          {{ $t('notifications.view_strategy') }}
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<script>
import { strategyApi } from '@/api'
import { useNotificationStore } from '@/stores'
import AppPagination from '@/components/AppPagination.vue'
import {notificationPayload, notificationFields, notificationCategory, notificationTime} from '@/utils/notificationDetail'

const MESSAGE_PREVIEW_LIMIT = 220

function decodeHtmlEntities(value) {
  if (!value) return ''
  if (typeof document === 'undefined') {
    return value
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
  }
  const textarea = document.createElement('textarea')
  textarea.innerHTML = value
  return textarea.value
}

function toPlainNotificationText(value, options = {}) {
  const { limit = 0, preserveLines = false } = options
  let text = decodeHtmlEntities(String(value || ''))
  if (!text.trim()) return ''

  text = text
    .replace(/<\s*(style|script|head|noscript|svg|canvas|meta|link)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|section|article|header|footer|h[1-6]|li|tr|table)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')

  text = decodeHtmlEntities(text)
    .replace(/\.[a-z0-9_-]+\s*\{[^{}]*\}/gi, ' ')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(preserveLines ? /\n{3,}/g : /\s*\n\s*/g, preserveLines ? '\n\n' : ' ')
    .trim()

  if (preserveLines) {
    text = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n')
  } else {
    text = text.replace(/\s{2,}/g, ' ')
  }

  if (!limit || text.length <= limit) return text
  return `${text.slice(0, limit).trim()}...`
}

export default {
  name: 'Notifications',
  components: { AppPagination },

  data() {
    return {
      loading: false,
      refreshing: false,
      showDetail: false,
      selectedNotification: null,
      activeCategory: 'all',
      loadFailed: false,
      markingAllRead: false,
      currentPage: 1,
      pageSize: 10
    }
  },

  computed: {
    notificationStore() {
      return useNotificationStore()
    },
    notifications() {
      return this.notificationStore.notifications
    },
    groupedNotifications() {
      return [...this.notifications].sort((a,b)=>this.notificationTimestamp(b)-this.notificationTimestamp(a))
    },
    filteredNotifications() {
      if (this.activeCategory === 'all') return this.groupedNotifications
      return this.groupedNotifications.filter((item) => this.getType(item) === this.activeCategory)
    },
    displayedNotifications() {
      const start = (this.currentPage - 1) * this.pageSize
      return this.filteredNotifications.slice(start, start + this.pageSize)
    },
    pageCount() {
      return Math.max(1, Math.ceil(this.filteredNotifications.length / this.pageSize))
    },
    filteredUnreadCount() {
      return this.filteredNotifications.filter((item) => !item.is_read && !item.read).length
    },
    categoryFilters() {
      const options = [
        ['all', 'notifications.category_all'],
        ['alert', 'notifications.category_alert'],
        ['trade', 'notifications.category_trade'],
        ['signal', 'notifications.category_signal'],
        ['system', 'notifications.category_system']
      ]
      return options.map(([value, key]) => ({
        value,
        label: this.$t(key),
        count: value === 'all'
          ? this.groupedNotifications.length
          : this.groupedNotifications.filter((item) => this.getType(item) === value).length
      }))
    }
  },

  watch: {
    activeCategory() {
      this.currentPage = 1
    },
    pageCount(value) {
      this.currentPage = Math.min(this.currentPage, value)
    }
  },

  mounted() {
    this.loadNotifications()
  },

  methods: {
    onCategoryKeydown(event, category) {
      const index = this.categoryFilters.findIndex((filter) => filter.value === category)
      const count = this.categoryFilters.length
      const next = { ArrowRight: (index + 1) % count, ArrowLeft: (index + count - 1) % count, Home: 0, End: count - 1 }[event.key]
      if (next === undefined) return
      event.preventDefault()
      this.activeCategory = this.categoryFilters[next].value
      event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next]?.focus()
    },

    onPageChange() {
      this.$nextTick(() => this.$refs.listStart?.scrollIntoView({ block: 'start', behavior: 'instant' }))
    },

    async loadNotifications() {
      if (this.loading) return
      this.loading = true
      this.loadFailed = false
      try {
        const [listRes, unreadRes] = await Promise.all([
          strategyApi.getNotifications({ limit: 200 }),
          strategyApi.getUnreadNotificationCount()
        ])
        this.notificationStore.setNotifications(listRes.data || [])
        this.notificationStore.setUnreadCount(unreadRes.data || 0)
        this.currentPage = 1
      } catch (error) {
        this.loadFailed = true
        console.error('Load notifications failed:', error)
      } finally {
        this.loading = false
      }
    },

    async onRefresh() {
      await this.loadNotifications()
      this.refreshing = false
    },

    getType(item) { return notificationCategory(item) },
    detailFields(item) { return notificationFields(item) },
    fieldValue(field) { if(field.key==='method'){const methods={login_success:'passwordLogin',password_login:'passwordLogin',login:'passwordLogin',login_via_code:'codeLogin',mfa_login_success:'mfaLogin',oauth_login:'oauthLogin'};if(methods[field.value])return this.$t('profile_detail.'+methods[field.value])}if(field.key==='mode'&&['live','paper','signal'].includes(field.value))return this.$t(field.value==='live'?'credentials.environment_live':field.value==='paper'?'audit.paperMode':'notifications.category_signal');const key='notifications.action_label_'+field.value;return field.key==='signal'&&this.$te(key)?this.$t(key):field.value },
    fullTime(value) { return notificationTime(value)?.toLocaleString(this.$i18n.locale) || '—' },
    getIcon(item) {
      const payload = notificationPayload(item)
      if (payload.display?.template === 'security.login' || payload.event === 'security.login' || item.signal_type === 'security_login') return 'shield-o'
      const type = this.getType(item)
      const map = {
        signal: 'bell',
        trade: 'exchange',
        alert: 'warning-o',
        system: 'setting-o'
      }
      return map[type]
    },

    getTitle(item) {
      const payload=notificationPayload(item)
      if(payload.display?.template==='security.login' || item.signal_type==='security_login')return this.$t('profile_detail.loginAlert')
      const action = this.signalAction(item)
      const symbol = this.notificationSymbol(item)
      if (action) {
        return this.$t(`notifications.action_${action}`, { symbol: symbol || this.$t('notifications.the_strategy') })
      }
      if(item.title) return toPlainNotificationText(item.title)
      const type = this.getType(item)
      return this.$t(`notifications.default_${type}_title`)
    },

    getMessage(item) { const fields=this.detailFields(item);if(fields.length)return fields.slice(0,4).map(field=>`${this.$t('profile_detail.'+field.key)}: ${this.fieldValue(field)}`).join(' · ');return toPlainNotificationText(item.message || item.content, {limit:MESSAGE_PREVIEW_LIMIT}) || this.$t('notifications.no_content') },
    getDetailMessage(item) { return toPlainNotificationText(item.message || item.content, {preserveLines:true}) || this.$t('notifications.no_content') },
    signalAction(item) {
      const text = `${item.event_type || ''} ${item.title || ''} ${item.message || ''} ${item.content || ''}`.toLowerCase()
      const actions = ['open_long', 'open_short', 'add_long', 'add_short', 'close_long', 'close_short']
      return actions.find((action) => text.includes(action)) || ''
    },

    notificationSymbol(item) {
      const direct = item.symbol || item.trading_symbol
      if (direct) return String(direct).toUpperCase()
      const text = `${item.title || ''} ${item.message || ''} ${item.content || ''}`
      const match = text.match(/\b([A-Z0-9]{2,12})[/-](USDT|USD|USDC|BTC|ETH)\b/i)
      return match ? `${match[1].toUpperCase()}/${match[2].toUpperCase()}` : ''
    },

    notificationTimestamp(item) {
      const value = item?.created_at || item?.timestamp
      if (typeof value === 'number') return value * (value < 1e12 ? 1000 : 1)
      const parsed = new Date(value || 0).getTime()
      return Number.isFinite(parsed) ? parsed : 0
    },

    formatTime(value) {
      const date = notificationTime(value)
      if(!date) return '—'
      if (Number.isNaN(date.getTime())) return this.$t('notifications.just_now')
      const now = Date.now()
      const diff = now - date.getTime()
      if (diff < 60 * 1000) return this.$t('notifications.just_now')
      if (diff < 60 * 60 * 1000) {
        return this.$t('notifications.minutes_ago', { n: Math.floor(diff / 60000) })
      }
      if (diff < 24 * 60 * 60 * 1000) {
        return this.$t('notifications.hours_ago', { n: Math.floor(diff / 3600000) })
      }
      return date.toLocaleDateString(this.$i18n.locale, { month: 'numeric', day: 'numeric' })
    },

    async markRead(item) {
      const members = item._members || [item]
      const unread = members.filter((member) => !member.is_read && !member.read)
      if (!unread.length) return
      try {
        const results = await Promise.allSettled(unread.map((member) => strategyApi.markNotificationRead(member.id)))
        results.forEach((result,index) => {if(result.status==='fulfilled') this.notificationStore.markAsRead(unread[index].id)})
      } catch (error) {
        console.error('Mark notification read failed:', error)
      }
    },

    openNotification(item) {
      this.selectedNotification = item
      this.showDetail = true
      this.markRead(item)
    },

    goToStrategy(id) {
      this.showDetail = false
      this.$router.push(`/trading/strategy/${id}`)
    },

    async markAllRead() {
      if (this.loading || this.markingAllRead || !this.notificationStore.unreadCount) return
      this.markingAllRead = true
      try {
        await strategyApi.markAllNotificationsRead()
        this.notificationStore.markAllAsRead()
      } catch (error) {
        console.error('Mark all notifications read failed:', error)
      } finally {
        this.markingAllRead = false
      }
    }
  }
}
</script>

<style scoped>
.notifications-page {
  min-height: 100vh;
  padding-bottom: 24px;
  background: transparent;
}

.notifications-page :deep(.van-nav-bar) { background: transparent; }
.notifications-page :deep(.van-nav-bar__title),
.notifications-page :deep(.van-nav-bar__arrow),
.notifications-page :deep(.van-nav-bar .van-icon) { color: var(--text); }

.nav-link {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-ink);
  font-size: 14px;
  font-weight: 600;
}

.notifications-page :deep(.notification-detail-popup) {
  max-height: 82vh;
  background: var(--bg-elevated);
  color: var(--text);
}

.notifications-page :deep(.notification-detail-popup .van-popup__close-icon) {
  color: var(--text-3);
}

.detail-panel {
  padding: 22px 18px calc(22px + env(safe-area-inset-bottom));
  max-height: 82vh;
  overflow-y: auto;
}

.detail-type {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-right: 28px;
  font-size: 12px;
  color: var(--text-3);
}

.detail-icon {
  width: 34px;
  height: 34px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
}

.detail-icon.signal {
  background: var(--c-amber-soft);
  color: var(--c-amber);
}

.detail-icon.trade {
  background: var(--up-soft);
  color: var(--up);
}

.detail-icon.alert {
  background: var(--down-soft);
  color: var(--down);
}
.detail-icon.system {
  background: color-mix(in srgb, var(--c-blue) 14%, var(--surface-raised));
  color: var(--c-blue);
}

.detail-title {
  margin: 14px 28px 10px 0;
  font-size: 19px;
  line-height: 1.35;
  font-weight: 800;
  color: var(--text);
}

.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.detail-body {
  padding: 14px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}
.detail-action { margin-top: 14px; }
</style>
