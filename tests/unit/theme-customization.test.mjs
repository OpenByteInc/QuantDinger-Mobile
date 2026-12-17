import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { accentForeground, contrastRatio, normalizeThemeColor, themeContrastColors, THEME_COLORS } from '../../src/utils/themeColors.js'
import homeDesign from '../../src/locales/home-design.js'
import { DEFAULT_THEME } from '../../src/config/index.js'

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

test('all theme presets keep filled controls and accent labels readable', () => {
  for (const { color } of THEME_COLORS) {
    const palette = themeContrastColors(color)
    assert.ok(contrastRatio(color, accentForeground(color)) >= 4.5, color)
    assert.ok(contrastRatio(palette.action, palette.onAction) >= 4.5, `${color} action`)
    for (const background of ['#FFFFFF', '#F7F9FC']) {
      assert.ok(contrastRatio(palette.inkLight, background) >= 4.5, `${color} light text`)
    }
    for (const background of ['#171717', '#1D1F22']) {
      assert.ok(contrastRatio(palette.inkDark, background) >= 4.5, `${color} dark text`)
    }
  }
})

test('first visits use dark mode and daybreak blue without replacing saved accents', () => {
  assert.equal(DEFAULT_THEME, 'dark')
  assert.equal(normalizeThemeColor(), '#1890FF')
  assert.equal(normalizeThemeColor('invalid'), '#1890FF')
  assert.equal(normalizeThemeColor(' #2f54eb '), '#2F54EB')
})

test('desktop color presets have localized names and readable controls', () => {
  assert.deepEqual(THEME_COLORS.map(({ color }) => color), ['#F5222D', '#FA541C', '#FAAD14', '#13C2C2', '#52C41A', '#1890FF', '#2F54EB', '#722ED1'])
  assert.equal(accentForeground('#13C2C2'), '#000000')
  assert.equal(accentForeground('#2F54EB'), '#FFFFFF')
  for (const locale of Object.values(homeDesign)) {
    for (const { key } of THEME_COLORS) assert.ok(locale[key])
  }
})

test('the mobile product supports persistent theme and accent preferences', async () => {
  const [baseStyles, v2Styles, accountStyles, appShell, settings, languagePage, entry] = await Promise.all([
    read('src/styles/index.css'),
    read('src/styles/v2.css'),
    read('src/styles/account-pages.css'),
    read('src/App.vue'),
    read('src/stores/index.js'),
    read('src/views/profile/Language.vue'),
    read('src/main.js')
  ])

  assert.match(baseStyles, /--bg: #ffffff/)
  assert.match(baseStyles, /--bg-elevated: #ffffff/)
  assert.match(baseStyles, /--border: #e2e8f0/)
  assert.match(v2Styles, /--v2-bg: #f4f6f8/)
  assert.match(v2Styles, /--v2-surface: #ffffff/)
  assert.match(v2Styles, /--v2-line: #e2e8f0/)
  assert.match(appShell, /\.app-container\.ivory-shell,[\s\S]*background: var\(--bg\)/)
  assert.match(appShell, /\.app-container\.ivory-shell[\s\S]*--v2-bg: var\(--bg\)/)
  assert.match(appShell, /\.app-container\.ivory-shell[\s\S]*--v2-surface: var\(--bg-elevated\)/)
  assert.doesNotMatch(`${baseStyles}${v2Styles}${appShell}`, /#(?:f2e7d7|eadbc6)/i)
  assert.doesNotMatch(appShell, /\.app-container\.ivory-shell[\s\S]*--(?:v2-surface|bg-elevated): #fffdf8/)
  assert.match(v2Styles, /--v2-brand: var\(--pc-accent, #2F54EB\)/)
  assert.match(v2Styles, /\.v2-card[^}]*background: transparent/)
  assert.match(accountStyles, /background: var\(--v2-surface\)/)
  assert.doesNotMatch(accountStyles, /#b08a42|border-radius: 0 !important/)
  assert.match(accountStyles, /\.account-page \.van-cell-group--inset/)
  assert.match(baseStyles, /html\[data-theme='dark'\]/)
  assert.match(baseStyles, /--bg: #090d14/)
  assert.match(v2Styles, /html\[data-theme='dark'\]/)
  assert.match(settings, /theme: readInitialTheme\(\)/)
  assert.match(settings, /setTheme\(theme\)/)
  assert.match(settings, /toggleTheme\(\)/)
  assert.match(appShell, /useSettingsStore\(\)/)
  assert.match(appShell, /watch\(\(\) => settingsStore\.theme/)
  assert.match(appShell, /root\.dataset\.theme !== theme/)
  assert.match(settings, /accent: readInitialAccent\(\)/)
  assert.match(settings, /setAccent\(value\)/)
  assert.match(languagePage, /THEME_COLORS/)
  assert.match(languagePage, /setAccent\(value\)/)
  assert.match(entry, /dark \? Style\.Dark : Style\.Light/)
  assert.match(entry, /void syncStatusBar\(\)/)
})

test('login initializes the settings store before rendering locale controls', async () => {
  const login = await read('src/views/login/index.vue')

  const header = login.match(/<header class="login-header">([\s\S]*?)<\/header>/)?.[1] || ''
  assert.equal(header.match(/<img\b/g)?.length, 1)
  assert.match(header, /class="logo-image"/)
  assert.match(login, /import \{ useSettingsStore, useUserStore \} from '@\/stores'/)
  assert.match(login, /settingsStore: useSettingsStore\(\)/)
  assert.match(login, /\.brand-copy h1 \{[\s\S]*font-family: var\(--font-display\)/)
  assert.match(login, /\.login-page \.login-shell \.input-wrapper \{[\s\S]*background: var\(--bg-elevated\)/)
  assert.match(login, /\.tab\.active::after \{[\s\S]*background: var\(--accent-gold\)/)
  assert.doesNotMatch(login, /\.brand-copy h1 \{[^}]*font-weight: (?:7|8|9)\d\d/)
})

test('profile menu pages share the research surface and typography', async () => {
  const [accountStyles, notificationSettings, credits, credentialForm, purchases] = await Promise.all([
    read('src/styles/account-pages.css'),
    read('src/views/profile/NotificationSettings.vue'),
    read('src/views/profile/Credits.vue'),
    read('src/views/profile/CredentialForm.vue'),
    read('src/views/market/MyPurchases.vue')
  ])

  assert.match(notificationSettings, /class="notif-settings-page account-page"/)
  assert.match(credits, /class="credits-page account-page"/)
  assert.match(credentialForm, /class="credential-form-page account-page"/)
  assert.match(accountStyles, /\.reward-summary,\.invite-card,\.records-section/)
  assert.match(accountStyles, /\.account-page\.notif-settings-page \.card/)
  assert.match(accountStyles, /\.account-page\.page \.list/)
  assert.match(purchases, /class="page account-page"/)
})

test('market home follows the shared QuantDinger accent palette', async () => {
  const source = await read('src/views/v2/home-dashboard.css') + await read('src/views/v2/StrategyHub.vue')

  assert.match(source, /background: var\(--v2-surface\)/)
  assert.match(source, /background: var\(--action-color, var\(--v2-brand\)\)/)
  assert.match(source, /color: var\(--v2-brand-strong\)/)
  assert.match(source, /\.strategy-page \.up \{ color: var\(--v2-green\)/)
  assert.match(source, /\.strategy-page \.down \{ color: var\(--v2-red\)/)
})

test('primary mobile screens use the shared QuantDinger sans type system', async () => {
  const [baseStyles, entry, market, live, research, profile, chart, marketChart, trade] = await Promise.all([
    read('src/styles/index.css'),
    read('src/main.js'),
    read('src/views/v2/StrategyHub.vue'),
    read('src/views/v2/LiveOverview.vue'),
    read('src/views/v2/AiResearch.vue'),
    read('src/views/v2/ProfileHub.vue'),
    read('src/views/indicator/Chart.vue'),
    read('src/components/MarketChart.vue'),
    read('src/components/ChartTradePanel.vue')
  ])
  const primaryScreens = `${market}${live}${research}${profile}${chart}${trade}`
  assert.match(baseStyles, /--font-sans:/)
  assert.match(baseStyles, /--font-display: var\(--font-sans\)/)
  assert.doesNotMatch(entry, /@fontsource-variable\/source-serif-4/)
  assert.match(market, /font-family: var\(--font-display\)/)
  assert.match(research, /\.research-shell \{[^}]*font-family: var\(--font-sans\)/)
  assert.match(chart, /font-family: var\(--font-display\)/)
  assert.match(marketChart, /upColor:up/)
  assert.match(marketChart, /downColor:down/)
  assert.match(marketChart, /indicator:\{bars:\[\{upColor:up,downColor:down/)
  assert.match(baseStyles, /:where\(h1, h2, h3\)[\s\S]*font-family: var\(--font-display\)/)
  assert.match(baseStyles, /button\[aria-selected='true'\]/)
  assert.doesNotMatch(primaryScreens, /Times New Roman/)
})

test('dark mode keeps the profile toggle accessible and the AI mark visible', async () => {
  const [profile, baseStyles, quantCat, modelLogo] = await Promise.all([
    read('src/views/v2/ProfileHub.vue'),
    read('src/styles/index.css'),
    read('src/components/QuantCat.vue'),
    read('src/components/AiModelLogo.vue')
  ])

  assert.match(profile, /t\('sidebar\.theme_toggle'\)/)
  assert.match(profile, /settingsStore\.toggleTheme\(\)/)
  assert.match(profile, /class="theme-icon theme-icon-sun"/)
  assert.match(profile, /class="theme-icon theme-icon-moon"/)
  assert.doesNotMatch(profile, /profile-theme-toggle[^>]*>[\s\S]{0,220}profile\.theme_(?:light|dark)/)
  assert.match(baseStyles, /html\[data-theme='dark'\] \.quant-cat \.cat-art[\s\S]*filter: invert/)
  assert.doesNotMatch(quantCat, /:global\(html\[data-theme='dark'\]\)/)
  assert.match(modelLogo, /:global\(\[data-theme="dark"\] \.model-logo img\.mono\)\{filter:invert\(1\)\}/)
  assert.doesNotMatch(modelLogo, /:global\(\[data-theme="dark"\]\) \.model-logo img\.mono\{filter:invert\(1\)\}/)
})

test('phone layouts use compact spacing without sparse metric cells', async () => {
  const [profile, chart, tradePanel, strategyDetail] = await Promise.all([
    read('src/views/v2/ProfileHub.vue'),
    read('src/views/indicator/chart-workspace.css'),
    read('src/components/chart-trade-workspace.css'),
    read('src/views/trading/running-detail.css')
  ])

  assert.match(profile, /\.stats button \{[^}]*min-height: 44px/)
  assert.match(profile, /\.menu-list button \{[^}]*min-height: 52px/)
  assert.match(chart, /\.signal-summary \{[^}]*min-height:44px;[^}]*margin:0 var\(--page-gutter\);/)
  assert.match(tradePanel, /\.liquidity-snapshot \.depth-side \{[^}]*grid-auto-rows: minmax\(16px, 1fr\);/)
  assert.match(tradePanel, /\.liquidity-snapshot \.depth-row \{[^}]*grid-template-columns: minmax\(60px,\s*1fr\) minmax\(0,\s*1fr\);[^}]*min-height: 0;/)
  assert.match(strategyDetail, /\.metric-grid \{[^}]*grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/)
  assert.match(strategyDetail, /\.metric-grid article:nth-child\(-n\+2\) \{[^}]*grid-column: span 3;[^}]*border-bottom: 1px solid var\(--border\)/)
})
