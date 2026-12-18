<template>
  <div class="notif-settings-page account-page">
    <van-nav-bar fixed placeholder safe-area-inset-top
      :title="$t('notif_settings.title')"
      left-arrow
      :border="false"
      @click-left="$router.back()"
    />

    <!-- Hint -->
    <div class="hint-card">
      <van-icon name="info-o" class="hint-icon" />
      <span>{{ $t('notif_settings.hint') }}</span>
    </div>

    <!-- Default channels -->
    <div class="card">
      <div class="card-title">{{ $t('notif_settings.default_channels') }}</div>
      <p class="card-desc">{{ $t('notif_settings.default_channels_desc') }}</p>
      <div class="notification-channels">
        <label v-for="item in channelOptions" :key="item.value">
          <van-icon :name="item.icon" /> {{ item.label }}
          <input v-model="channels" type="checkbox" role="switch" :value="item.value" :disabled="saving" />
        </label>
      </div>
    </div>

    <!-- Telegram -->
    <div v-show="channels.includes('telegram')" class="card">
      <div class="card-title">
        <van-icon name="chat-o" class="title-icon tg" />
        Telegram
      </div>
      <van-field label-align="top"
        v-model="form.telegram_bot_token"
        :label="$t('notif_settings.tg_bot_token')"
        :placeholder="$t('notif_settings.tg_bot_token_ph')"
        type="password"
      />
      <p class="field-hint">{{ $t('notif_settings.tg_bot_token_hint') }} <a @click.stop="openLink('https://t.me/BotFather')">@BotFather</a></p>

      <van-field label-align="top"
        v-model="form.telegram_chat_id"
        :label="$t('notif_settings.tg_chat_id')"
        :placeholder="$t('notif_settings.tg_chat_id_ph')"
      />
      <p class="field-hint">{{ $t('notif_settings.tg_chat_id_hint') }}</p>
    </div>

    <!-- Email -->
    <div v-show="channels.includes('email')" class="card">
      <div class="card-title">
        <van-icon name="envelop-o" class="title-icon email" />
        {{ $t('notif_settings.email') }}
      </div>
      <van-field label-align="top"
        v-model="form.email"
        :label="$t('notif_settings.email_label')"
        :placeholder="$t('notif_settings.email_ph')"
      />
      <p class="field-hint">{{ $t('notif_settings.email_hint') }}</p>
    </div>

    <!-- Phone / SMS -->
    <div v-show="channels.includes('phone')" class="card">
      <div class="card-title">
        <van-icon name="phone-o" class="title-icon sms" />
        {{ $t('notif_settings.sms') }}
      </div>
      <van-field label-align="top"
        v-model="form.phone"
        :label="$t('notif_settings.phone_label')"
        :placeholder="$t('notif_settings.phone_ph')"
      />
      <p class="field-hint">{{ $t('notif_settings.phone_hint') }}</p>
    </div>

    <!-- Discord -->
    <div v-show="channels.includes('discord')" class="card">
      <div class="card-title">
        <van-icon name="comment-o" class="title-icon discord" />
        Discord
      </div>
      <van-field label-align="top"
        v-model="form.discord_webhook"
        :label="$t('notif_settings.discord_webhook')"
        :placeholder="$t('notif_settings.discord_webhook_ph')"
      />
      <p class="field-hint">{{ $t('notif_settings.discord_hint') }}</p>
    </div>

    <!-- Webhook -->
    <div v-show="channels.includes('webhook')" class="card">
      <div class="card-title">
        <van-icon name="link-o" class="title-icon webhook" />
        {{ $t('notif_settings.webhook') }}
      </div>
      <van-field label-align="top"
        v-model="form.webhook_url"
        :label="$t('notif_settings.webhook_url')"
        :placeholder="$t('notif_settings.webhook_url_ph')"
      />
      <p class="field-hint">{{ $t('notif_settings.webhook_hint') }}</p>

      <van-field label-align="top"
        v-model="form.webhook_token"
        :label="$t('notif_settings.webhook_token')"
        :placeholder="$t('notif_settings.webhook_token_ph')"
        type="password"
      />
      <p class="field-hint">{{ $t('notif_settings.webhook_token_hint') }}</p>
    </div>

    <button type="button" class="daily-settings" @click="$router.push('/market?tab=daily')">
      <van-icon name="notes-o" />{{ $t('assetHome.dailyEntrySettings') }}<van-icon name="arrow" />
    </button>
    <div class="actions">
      <van-button plain block :disabled="!channels.length" :loading="testing" @click="handleTest">
        <van-icon name="send-gift-o" /> {{ $t('notif_settings.test') }}
      </van-button>
      <van-button type="primary" block :disabled="!channels.length" :loading="saving" @click="handleSave">
        {{ $t('notif_settings.save') }}
      </van-button>
    </div>
  </div>
</template>

<script>
import { showToast } from 'vant'
import { userApi } from '@/api'
import { openExternal } from '@/utils/external'

export default {
  name: 'NotificationSettings',
  data() {
    return {
      saving: false,
      testing: false,
      channels: ['browser'],
      form: {
        telegram_bot_token: '',
        telegram_chat_id: '',
        email: '',
        phone: '',
        discord_webhook: '',
        webhook_url: '',
        webhook_token: ''
      }
    }
  },
  computed: {
    channelOptions() {
      return [
        { value: 'browser', label: this.$t('notif_settings.ch_browser'), icon: 'bell' },
        { value: 'telegram', label: 'Telegram', icon: 'chat-o' },
        { value: 'email', label: this.$t('notif_settings.ch_email'), icon: 'envelop-o' },
        { value: 'phone', label: this.$t('notif_settings.ch_sms'), icon: 'phone-o' },
        { value: 'discord', label: 'Discord', icon: 'comment-o' },
        { value: 'webhook', label: 'Webhook', icon: 'link-o' }
      ]
    }
  },
  mounted() {
    this.load()
  },
  methods: {
    openLink(url) {
      openExternal(url)
    },
    async load() {
      try {
        const res = await userApi.getNotificationSettings()
        const d = res?.data || {}
        this.channels = d.default_channels && d.default_channels.length ? d.default_channels : ['browser']
        this.form.telegram_bot_token = d.telegram_bot_token || ''
        this.form.telegram_chat_id = d.telegram_chat_id || ''
        this.form.email = d.email || ''
        this.form.phone = d.phone || ''
        this.form.discord_webhook = d.discord_webhook || ''
        this.form.webhook_url = d.webhook_url || ''
        this.form.webhook_token = d.webhook_token || ''
      } catch (err) {
        console.error('Load notification settings failed:', err)
      }
    },
    async handleSave() {
      this.saving = true
      try {
        await userApi.updateNotificationSettings({
          default_channels: this.channels,
          ...this.form
        })
        showToast({ message: this.$t('notif_settings.saved'), type: 'success' })
      } catch (err) {
        console.error('Save failed:', err)
      } finally {
        this.saving = false
      }
    },
    async handleTest() {
      this.testing = true
      try {
        await userApi.testNotificationSettings()
        showToast({ message: this.$t('notif_settings.test_sent'), type: 'success' })
      } catch (err) {
        console.error('Test failed:', err)
      } finally {
        this.testing = false
      }
    }
  }
}
</script>

<style scoped>
.notif-settings-page {
  min-height: 100vh;
  padding-bottom: 40px;
  background: transparent;
}

:deep(.van-nav-bar) { background: transparent; }
:deep(.van-nav-bar .van-nav-bar__title),
:deep(.van-nav-bar .van-icon) { color: var(--text); }

.hint-icon {
  color: var(--v2-muted);
  font-size: 16px;
  flex-shrink: 0;
  margin-top: 1px;
}


.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.title-icon {
  width: 26px; height: 26px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: var(--v2-muted);
  background: var(--v2-surface-2);
}

.card-desc {
  margin: 4px 0 12px;
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.5;
}

.channel-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 8px;
  margin-top: 10px;
}

.channel-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 12px;
}
.channel-icon {
  width: 22px; height: 22px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  background: var(--v2-surface-2);
  color: var(--v2-muted);
}

.field-hint {
  margin: 4px 16px 10px;
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.5;
}
.field-hint a {
  color: var(--accent-ink);
  text-decoration: underline;
}

.card :deep(.van-cell) {
  background: transparent;
  padding-left: 0;
  padding-right: 0;
}
.card :deep(.van-field__label),
.card :deep(.van-field__control) {
  color: var(--text);
}
.card :deep(.van-field__control::placeholder) {
  color: var(--text-3);
}

.actions {
  margin: 20px var(--page-gutter) 0;
  display: grid;
  gap: 10px;
}

.actions :deep(.van-button) {
  border-radius: 14px;
  height: 46px;
  font-weight: 600;
}
.actions :deep(.van-button--primary) {
  background: var(--accent);
  border: none;
  color: var(--text-on-accent);
}
.notification-channels label,.daily-settings { display:flex; align-items:center; gap:10px; min-height:54px; font-size:15px; color:var(--v2-text); border-bottom:1px solid var(--v2-line); cursor:pointer; }
.notification-channels label:last-child { border:0; }
.notification-channels .van-icon,.daily-settings .van-icon { color:var(--v2-brand-strong); font-size:18px; }
.notification-channels input { appearance:none; flex:none; width:44px; height:26px; margin:0 0 0 auto; padding:3px; border-radius:16px; background:var(--v2-muted); cursor:pointer; }
.notification-channels input::before { content:''; display:block; width:20px; height:20px; border-radius:50%; background:white; }
.notification-channels input:checked { background:var(--v2-brand); }
html[data-accent='silver'] .notification-channels input:not(:checked) { background:var(--border-strong); }
.notification-channels input:checked::before { transform:translateX(18px); background:var(--v2-on-brand); }
.daily-settings { padding-inline:4px; margin:0 var(--page-gutter) 12px; width:calc(100% - 2 * var(--page-gutter)); background:none; border:0; }
.daily-settings .van-icon:last-child { margin-left:auto; color:var(--v2-muted); }
</style>

<style scoped>
.card :deep(.van-field__label){width:100%;margin:0 0 7px;white-space:normal;font-size:13px}.card :deep(.van-field__body){min-height:44px;padding:0 12px;border:1px solid var(--border);border-radius:8px;background:var(--v2-surface-2)}.card :deep(.van-cell:after){display:none}.field-hint{margin:4px 0 10px}.card-title{margin-bottom:12px}
</style>
