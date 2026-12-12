<template>
  <div class="page account-page">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="$t('v2.profile.languageTheme')" left-arrow @click-left="$router.back()" />
    <section class="settings-section language-section">
      <h2>{{ $t('appearance.language') }}</h2>
      <van-cell-group inset>
        <van-cell
          v-for="item in options"
          :key="item.value"
          :title="item.label"
          clickable
          @click="onSelect(item.value)"
        >
          <template #right-icon>
            <van-icon v-if="current === item.value" name="success" color="var(--accent-ink)" size="18" />
          </template>
        </van-cell>
      </van-cell-group>
    </section>

    <section class="settings-section mode-section">
      <h2>{{ $t('appearance.mode') }}</h2>
      <div class="theme-grid">
        <button v-for="mode in ['light', 'dark']" :key="mode" type="button"
          class="theme-option" :class="{ selected: settingsStore.theme === mode }"
          :aria-pressed="settingsStore.theme === mode" @click="settingsStore.setTheme(mode)">
          <span class="theme-option-copy">{{ $t('appearance.' + mode) }}</span>
          <van-icon v-if="settingsStore.theme === mode" name="success" />
        </button>
      </div>
    </section>
    <section class="settings-section theme-section">
      <h2>{{ $t('home_design.theme') }}</h2>
      <div class="theme-grid" role="list">
        <button
          v-for="item in themeOptions"
          :key="item.key"
          type="button"
          class="theme-option"
          :class="{ selected: accent === item.color }"
          :aria-pressed="accent === item.color"
          @click="onAccentSelect(item.color)"
        >
          <span class="theme-swatch" :style="{ backgroundColor: item.color }" aria-hidden="true"></span>
          <span class="theme-option-copy">{{ item.label }}</span>
          <van-icon v-if="accent === item.color" name="success" />
        </button>
      </div>
    </section>
  </div>
</template>

<script>
import { showToast } from 'vant'
import { useSettingsStore } from '@/stores'
import { THEME_COLORS } from '@/utils/themeColors'

export default {
  name: 'LanguageSetting',
  computed: {
    settingsStore() { return useSettingsStore() },
    current() { return this.settingsStore.locale },
    accent() { return this.settingsStore.accent },
    options() {
      return [
        { value: 'en-US', label: this.$t('language.en_us') },
        { value: 'zh-CN', label: this.$t('language.zh_cn') },
        { value: 'zh-TW', label: this.$t('language.zh_tw') },
        { value: 'ja-JP', label: this.$t('language.ja_jp') },
        { value: 'ko-KR', label: this.$t('language.ko_kr') }
      ]
    },
    themeOptions() {
      return THEME_COLORS.map((item) => ({
        ...item,
        label: this.$t(`home_design.${item.key}`)
      }))
    }
  },
  methods: {
    async onSelect(value) {
      try {
        if (!await this.settingsStore.setLocale(value)) return
      } catch {
        showToast({ message: this.$t('api_errors.network_error'), type: 'fail' })
        return
      }
      showToast({ message: this.$t('common.success'), type: 'success' })
    },
    onAccentSelect(value) {
      this.settingsStore.setAccent(value)
    }
  }
}
</script>

<style scoped>
.page { min-height: 100vh; padding-bottom: 24px; background: var(--bg); }
:deep(.van-nav-bar) { background: transparent; }
:deep(.van-nav-bar .van-nav-bar__title),
:deep(.van-nav-bar .van-icon) { color: var(--text); }
:deep(.van-cell-group--inset) {
  margin: 16px var(--page-gutter);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
}
:deep(.van-cell) { background: transparent; color: var(--text); }
:deep(.van-cell__title) { color: var(--text); }
.settings-section { margin: 24px var(--page-gutter) 0; }
.settings-section h2 { margin: 0 0 8px; color: var(--text-2); font-size: 12px; font-weight: 500; }
.language-section :deep(.van-cell-group--inset) { margin: 0; }
.theme-section { margin-top: 26px; }
.theme-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.theme-option { min-height: 52px; display: flex; align-items: center; gap: 9px; padding: 0 12px; border: 1px solid var(--v2-line); border-radius: 10px; background: var(--v2-surface); color: var(--v2-text); text-align: left; }
.theme-option.selected { border-color: var(--v2-brand); background: color-mix(in srgb, var(--v2-brand) 8%, var(--v2-surface)); }
.theme-swatch { width: 18px; height: 18px; flex: 0 0 18px; border: 2px solid color-mix(in srgb, #fff 72%, transparent); border-radius: 50%; box-shadow: 0 0 0 1px color-mix(in srgb, var(--v2-text) 12%, transparent); }
.theme-option-copy { min-width: 0; flex: 1; font-size: 14px; }
.theme-option > .van-icon { color: var(--accent-ink); font-size: 16px; }
</style>
