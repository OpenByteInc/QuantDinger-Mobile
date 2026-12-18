<template>
  <div class="page account-page">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="$t('v2.profile.languageTheme')" left-arrow @click-left="$router.back()" />
    <section class="settings-section mode-section">
      <h2>{{ $t('appearance.mode') }}</h2>
      <div class="mode-options">
        <button v-for="mode in ['dark', 'light']" :key="mode" type="button"
          class="mode-option"
          :aria-pressed="settingsStore.theme === mode" @click="settingsStore.setTheme(mode)">
          <span>{{ $t('appearance.' + mode) }}</span>
          <van-icon v-if="settingsStore.theme === mode" name="success" aria-hidden="true" />
        </button>
      </div>
    </section>
    <section class="settings-section theme-section">
      <h2>{{ $t('home_design.theme') }}</h2>
      <div class="theme-grid">
        <button
          v-for="item in themeOptions"
          :key="item.key"
          type="button"
          class="theme-option"
          :aria-pressed="accent === item.color"
          @click="onAccentSelect(item.color)"
        >
          <span class="theme-swatch" :style="{ '--swatch': item.color, color: item.foreground }" aria-hidden="true">
            <van-icon v-if="accent === item.color" name="success" />
          </span>
          <span>{{ item.label }}</span>
        </button>
      </div>
    </section>
    <section class="settings-section language-section">
      <h2>{{ $t('appearance.language') }}</h2>
      <van-cell-group inset>
        <van-cell
          v-for="item in options"
          :key="item.value"
          :title="item.label"
          :aria-pressed="current === item.value"
          clickable
          @click="onSelect(item.value)"
        >
          <template #right-icon>
            <van-icon v-if="current === item.value" name="success" aria-hidden="true" color="var(--accent-ink)" size="18" />
          </template>
        </van-cell>
      </van-cell-group>
    </section>

  </div>
</template>

<script>
import { showToast } from 'vant'
import { useSettingsStore } from '@/stores'
import { accentForeground, THEME_COLORS } from '@/utils/themeColors'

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
        foreground: accentForeground(item.color),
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
.page { padding-bottom: calc(24px + var(--safe-area-bottom, 0px)); }
.settings-section { margin: 22px var(--page-gutter) 0; }
.mode-section { margin-top: 12px; }
.settings-section h2 { margin: 0 0 10px; line-height: 1.4; }
.mode-options, .theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 10px;
}
.mode-option, .theme-option {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 8px var(--row-inset);
  border: 0;
  border-radius: var(--control-radius);
  background: transparent;
  color: var(--v2-text);
  font-size: 15px;
  text-align: start;
  overflow-wrap: anywhere;
}
.mode-option {
  justify-content: center;
  border: 1px solid var(--v2-line);
  color: var(--v2-muted);
}
.mode-option[aria-pressed=true] {
  background: var(--panel-tint);
  border-color: color-mix(in srgb, var(--v2-brand) 55%, var(--v2-line));
  color: var(--accent-ink);
  font-weight: 600;
}
.theme-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.theme-option { padding: 8px; gap: 8px; font-size: 14px; }
.theme-swatch {
  display: grid;
  place-items: center;
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--swatch);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 10%);
}
.theme-option[aria-pressed=true] { font-weight: 600; background: var(--v2-surface-2); }
.theme-option[aria-pressed=true] .theme-swatch { outline: 2px solid var(--accent-ink); outline-offset: 2px; }
@media (max-width: 355px) {
  .theme-option { flex-direction: column; gap: 6px; padding-inline: 2px; }
}
.theme-option:active { background: var(--v2-surface-2); }
.language-section :deep(.van-cell-group--inset) { margin: 0; border-radius: 0; }
.language-section :deep(.van-cell) {
  --van-cell-horizontal-padding: var(--row-inset);
  padding: 14px var(--row-inset);
  min-height: 52px;
}
.language-section :deep(.van-cell[aria-pressed=true]) { color: var(--accent-ink); font-weight: 600; }
</style>
