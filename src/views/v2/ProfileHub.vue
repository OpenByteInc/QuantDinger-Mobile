<template>
  <div class="v2-page profile-page">
    <van-button v-if="failed" block @click="loadData">{{ t('audit.loadFailed') }}</van-button>
    <header class="profile-head">
      <h1>{{ t('v2.nav.profile') }}</h1>
      <div class="profile-actions">
        <button class="profile-action profile-theme-toggle" type="button" :aria-label="t('sidebar.theme_toggle')" @click="settingsStore.toggleTheme()">
          <svg v-if="settingsStore.theme === 'dark'" class="theme-icon theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/>
          </svg>
          <svg v-else class="theme-icon theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>
          </svg>
        </button>
        <button class="profile-action profile-notifications" type="button" :aria-label="t('profile.notifications')" @click="router.push('/profile/notifications')"><van-icon name="envelop-o"/><span v-if="notificationStore.unreadCount">{{ notificationStore.unreadCount > 99 ? '99+' : notificationStore.unreadCount }}</span></button>
      </div>
    </header>
    <section class="identity">
      <button class="identity-avatar" type="button" @click="router.push('/profile/account')"><img :src="avatarUrl" :alt="displayName" @error="onAvatarError"></button>
      <div class="identity-copy">
        <button class="identity-name" type="button" :title="displayName" @click="router.push('/profile/account')"><h2>{{ displayName }} <span v-if="isVip"><van-icon name="gem-o"/>{{ t('v2.profile.vip') }}</span></h2></button>
        <div class="identity-email-line">
          <button class="identity-email" type="button" @click="router.push('/profile/account')">{{ displayedEmail }}</button>
          <button v-if="profileEmail" class="email-visibility" type="button" :aria-label="t(emailVisible ? 'profile_detail.hideEmail' : 'profile_detail.showEmail')" @click="emailVisible=!emailVisible"><van-icon :name="emailVisible ? 'eye-o' : 'closed-eye'"/></button>
        </div>
      </div>
      <button class="profile-action" type="button" :aria-label="t('profile.edit_profile')" @click="router.push('/profile/account')"><van-icon name="arrow" /></button>
    </section>
    <section class="stats v2-card"><button @click="router.push('/profile/credits')"><span>{{ t('v2.profile.points') }}</span><strong>{{ billing.credits == null ? '—' : formatCreditBalance(billing.credits) }}</strong></button><button v-if="marketplaceEnabled" @click="router.push({path:'/market/my-purchases',query:{asset_type:'script_template'}})"><span>{{ t('v2.profile.boughtStrategies') }}</span><strong>{{ purchaseCount }}</strong></button><button v-if="marketplaceEnabled" @click="router.push({path:'/market/my-purchases',query:{asset_type:'indicator'}})"><span>{{ t('v2.profile.boughtIndicators') }}</span><strong>{{ indicatorCount }}</strong></button></section>
    <button class="account v2-card" type="button" @click="router.push('/profile/credentials')">
      <span class="account-logo"><ExchangeLogo v-if="primaryCredential" :exchange="primaryCredential.exchange_id || ''" :size="28" /><van-icon v-else name="credit-pay" /></span>
      <span class="account-copy">
        <span class="account-heading"><span>{{ t('assetHome.manage') }}</span><small v-if="primaryProvider" :title="primaryProvider">{{ primaryProvider }}</small></span>
        <strong :title="primaryCredential?.name || primaryProvider">{{ primaryCredential?.name || primaryProvider || (credentials ? t('v2.profile.notConnected') : '—') }}</strong>
      </span>
      <van-icon name="arrow"/>
    </button>

    <section v-for="group in menuGroups" :key="group[0].path" class="menu-list v2-card">
      <button v-for="item in group" :key="item.path" type="button" @click="handleMenu(item)">
        <i class="menu-icon" :class="item.tone" aria-hidden="true"><van-icon :name="item.icon" /></i>
        <span>{{ item.label }}</span>
        <em v-if="item.meta">{{ item.meta }}</em>
        <van-icon name="arrow" aria-hidden="true" />
      </button>
    </section>
    <van-button class="logout-button" block plain @click="logout">{{ t('profile.logout') }}</van-button>
  </div>
</template>

<script setup>
import { formatCreditBalance } from '@/utils/creditBalance'
import { computed,onActivated,reactive,ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute,useRouter } from 'vue-router'
import { authApi,credentialsApi,getBaseUrl,marketApi,strategyApi,userApi } from '@/api'
import { SUPPORTED_LOCALES } from '@/locales'
import { useNotificationStore,useSettingsStore,useUserStore } from '@/stores'
import { showConfirmDialog } from 'vant'
import ExchangeLogo from '@/components/ExchangeLogo.vue'
import { EXCHANGE_BRANDS } from '@/constants/exchanges'
import { getAssetType } from '@/utils/marketRoutes'
import { maskEmail } from '@/utils/privacy'
import logoUrl from '@/assets/slogo.png'
defineOptions({name:'ProfileV2'})
const {t}=useI18n(); const router=useRouter(); const route=useRoute(); const userStore=useUserStore(); const settingsStore=useSettingsStore(); const notificationStore=useNotificationStore(); const billing=reactive({credits:null,is_vip:false,vip_expires_at:null}); const credentials=ref(null); const primaryCredential=computed(()=>credentials.value?.[0]); const mfa=ref(null);const failed=ref(false); const purchaseCount=ref(0); const indicatorCount=ref(0); const emailVisible=ref(false);
const primaryProvider = computed(() => {
  const exchange = String(primaryCredential.value?.exchange_id || '').toLowerCase()
  return EXCHANGE_BRANDS[exchange]?.name || exchange.toUpperCase()
})
const userInfo=computed(()=>userStore.userInfo); const displayName=computed(()=>userInfo.value?.nickname||userInfo.value?.username||t('v2.profile.title')); const profileEmail=computed(()=>String(userInfo.value?.email||'').trim()); const displayedEmail=computed(()=>profileEmail.value?(emailVisible.value?profileEmail.value:maskEmail(profileEmail.value)):t('profile.account_subtitle')); const isVip=computed(()=>billing.is_vip||(billing.vip_expires_at&&new Date(billing.vip_expires_at).getTime()>Date.now())); const languageLabel=computed(()=>SUPPORTED_LOCALES.find(x=>x.value===settingsStore.locale)?.label||settingsStore.locale)
const avatarUrl=computed(()=>{const raw=String(userInfo.value?.avatar||'').trim();if(!raw)return logoUrl;if(/^(https?:|data:|blob:)/i.test(raw))return raw;const base=getBaseUrl().replace(/\/$/,'');return raw.startsWith('/')?`${base}${raw}`:`${base}/${raw}`})
const marketplaceEnabled = ref(false)
const menuGroups = computed(() => [
  [
    {label:t('assetHome.title'),icon:'balance-o',tone:'aqua',path:'/market'},
    ...(marketplaceEnabled.value ? [{label:t('v2.profile.myPurchases'),icon:'cart-o',tone:'blue',path:'/market/my-purchases'}] : []),
    {label:t('v2.profile.pointsMember'),icon:'gem-o',tone:'amber',path:'/profile/credits'},
  ],
  [
    {label:t('v2.profile.accountSecurity'),icon:'shield-o',tone:'blue',path:'/profile/security'},
    {label:t('v2.profile.mfa'),icon:'scan',tone:'aqua',path:'/profile/mfa',meta:mfa.value===null?'—':t(mfa.value?'profile.enabled':'profile.disabled')},
    {label:t('v2.profile.loginLog'),icon:'records-o',tone:'violet',path:'/profile/login-logs'},
  ],
  [
    {label:t('v2.profile.notification'),icon:'envelop-o',tone:'amber',path:'/profile/notification-settings'},
    {label:t('v2.profile.languageTheme'),icon:'setting-o',tone:'slate',path:'/profile/language',meta:languageLabel.value},
    {label:t('profile.referral'),icon:'friends-o',tone:'violet',path:'/profile/referral'},
    {label:t('v2.profile.about'),icon:'info-o',tone:'blue',path:'/profile/about'}
  ]
])
onActivated(loadData)
let profileRequest = 0
async function loadData() {
  const request = ++profileRequest
  const session = userStore.sessionRevision
  failed.value = false
  const results = await Promise.allSettled([
    userApi.getProfile(), credentialsApi.list(), loadPurchases(session),
    strategyApi.getUnreadNotificationCount(), userApi.getMfaStatus()
  ])
  if (session !== userStore.sessionRevision || request !== profileRequest) return
  failed.value = results.some(item => item.status === 'rejected')
  const [profile, accounts, purchases, unread, security] = results
  if (profile.status === 'fulfilled') {
    const data = profile.value.data
    userStore.setUserInfo(data)
    Object.assign(billing, { credits: null }, data?.billing || {})
  } else {
    billing.credits = null
  }
  credentials.value = accounts.status === 'fulfilled' && Array.isArray(accounts.value.data) ? accounts.value.data : null
  if (purchases.status === 'fulfilled') {
    const items = purchases.value
    marketplaceEnabled.value = items !== null
    purchaseCount.value = (items || []).filter(x => getAssetType(x) === 'script_template').length
    indicatorCount.value = (items || []).filter(x => getAssetType(x) === 'indicator').length
  }
  if (unread.status === 'fulfilled') notificationStore.setUnreadCount(unread.value.data)
  if (security.status === 'fulfilled') mfa.value = Boolean(security.value.data?.enabled)
}
async function logout(){try{await showConfirmDialog({title:t('profile.logout'),message:t('profile.logout_confirm')})}catch{return}try{await authApi.logout()}finally{userStore.logout();router.replace('/login')}}
async function loadPurchases(session) {
  if (!await marketApi.marketplaceEnabled()) return null
  const items = []
  for (let page = 1; session === userStore.sessionRevision; page++) {
    const { data } = await marketApi.getMyPurchases({ page, page_size: 50 })
    const batch = data?.items || []
    items.push(...batch)
    if (!batch.length || items.length >= Number(data?.total || 0)) break
  }
  return items
}
function handleMenu(item){router.push(item.path)} function onAvatarError(e){if(e?.target)e.target.src=logoUrl}
</script>

<style scoped>
.profile-page.profile-page {
  width: 100%; max-width: 520px; min-height: 100%; margin: 0 auto;
  padding: var(--safe-area-top, 0px) var(--page-gutter) 32px;
  background: var(--v2-bg); color: var(--v2-text); font-family: var(--font-sans);
}
.profile-page .v2-card { background: var(--v2-surface); border: 1px solid var(--panel-line); border-radius: var(--panel-radius); box-shadow: var(--panel-shadow); }
.profile-actions { display: flex; align-items: center; gap: 4px; }
.profile-action { position: relative; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--v2-muted); font-size: 20px; cursor: pointer; }
.profile-action:active { background: var(--v2-surface-2); }
.theme-icon { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.profile-notifications span { position: absolute; top: 2px; right: 2px; min-width: 16px; padding: 1px 4px; border: 2px solid var(--v2-surface); border-radius: 12px; background: var(--v2-brand); color: var(--v2-on-brand); font-size: 10px; }
.identity { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 18px 2px; }
.identity-avatar, .identity-name, .identity-email { padding: 0; border: 0; background: transparent; color: var(--v2-text); text-align: left; }
.identity-avatar, .identity img { width: 56px; height: 56px; border-radius: 50%; }
.identity img { display: block; object-fit: cover; border: 1px solid var(--v2-line); }
.identity-copy { min-width: 0; }
.identity-name { display: block; max-width: 100%; }
.identity h2 { margin: 0; font-size: 20px; font-weight: 600; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.identity h2 span { display: inline-flex; align-items: center; gap: 4px; margin-left: 8px; color: var(--v2-brand); font-size: 11px; font-weight: 500; }
.identity-email-line { display: flex; align-items: center; gap: 4px; margin-top: 4px; }
.identity-email { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--v2-muted); font-size: 13px; }
.email-visibility { flex: 0 0 32px; display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--v2-muted); font-size: 16px; }
.stats { display: grid; grid-template-columns: 1.4fr 1fr 1fr; padding: 14px 0; }
.stats button { display: flex; flex-direction: column; align-items: center; justify-content: space-between; min-width: 0; min-height: 44px; padding: 0 8px; border: 0; background: transparent; color: var(--v2-text); }
.stats button + button { border-left: 1px solid var(--v2-line); }
.stats button:only-child { grid-column: 1 / -1; }
.stats span, .stats strong { display: block; }
.stats span { color: var(--v2-muted); font-size: 12px; line-height: 1.4; }
.stats strong { margin-top: 6px; font-size: clamp(16px, 4.8vw, 20px); font-weight: 650; letter-spacing: -.02em; line-height: 1.2; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.stats button:first-child strong { color: var(--accent-ink); }
.account { display: grid; grid-template-columns: 36px minmax(0, 1fr) 16px; align-items: center; gap: 12px; width: 100%; min-height: 68px; margin-top: 12px; padding: 12px 14px; color: var(--v2-text); text-align: left; }
.account-logo { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; background: var(--v2-surface-2); color: var(--v2-muted); font-size: 22px; }
.account-copy { min-width: 0; }
.account-heading { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 8px; color: var(--v2-muted); font-size: 12px; line-height: 1.4; }
.account-heading > span { min-width: 0; }
.account-heading small { flex: 0 1 auto; max-width: 100%; overflow-wrap: anywhere; font-size: 12px; font-weight: 400; }
.account-copy strong { display: block; margin-top: 4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; font-weight: 600; line-height: 1.4; }
.account > .van-icon { color: var(--v2-soft); font-size: 14px; }
.account:hover { border-color: var(--v2-soft); }
.menu-list { margin-top: 12px; overflow: hidden; }
.menu-list button { display: grid; position: relative; grid-template-columns: 28px minmax(0, 1fr) auto 14px; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 8px 14px; border: 0; background: transparent; color: var(--v2-text); text-align: left; }
.menu-icon {
  display: grid; place-items: center; width: 28px; height: 28px;
  border-radius: 7px; color: white; font-size: 17px; font-style: normal;
}
.menu-icon.blue { background: var(--glyph-blue); }
.menu-icon.aqua { background: var(--glyph-aqua); }
.menu-icon.amber { background: var(--glyph-amber); }
.menu-icon.violet { background: var(--glyph-violet); }
.menu-icon.slate { background: var(--glyph-slate); }
.menu-list span { min-width: 0; overflow-wrap: anywhere; font-size: 15px; font-weight: 500; line-height: var(--leading-body); }
.menu-list em { grid-column: 3; justify-self: end; max-width: 100px; color: var(--v2-muted); font-size: var(--type-meta); font-style: normal; }
.menu-list button > .van-icon:last-child { grid-column: 4; justify-self: end; color: var(--v2-soft); font-size: 14px; }
.profile-page .logout-button { min-height: 46px; margin-top: 18px; border: 1px solid var(--panel-line); border-radius: var(--panel-radius); background: var(--v2-surface); color: var(--v2-text); font-size: 14px; font-weight: 400; }
.profile-page button:focus-visible { outline: 2px solid var(--v2-brand); outline-offset: -2px; }
.menu-list button:active, .account:active { background: var(--v2-surface-2); }
@media (max-width: 360px) { .identity { grid-template-columns: 48px minmax(0, 1fr) auto; gap: 8px; } .identity-avatar, .identity img { width: 48px; height: 48px; } .identity h2 { font-size: 18px; } .stats button { padding-inline: 4px; } .stats strong { font-size: 16px; } .menu-list button { gap: 8px; } }

.profile-head { display:flex; align-items:center; justify-content:space-between; min-height:56px; }
.profile-head h1 { font-size:21px; margin:0; }
.identity { padding:12px 0 16px; }
.profile-page .stats, .profile-page .menu-list { background:none; border:0; border-radius:0; box-shadow:none; margin-top:0; }
.profile-page .stats { padding:0 0 12px; }
.stats button { display:flex; flex-direction:column-reverse; align-items:center; gap:4px; }
.stats button strong, .stats button:first-child strong { font-size:18px; color:var(--v2-text); margin:0; }
.profile-page .account { background:transparent; border:1px solid var(--panel-line); margin:4px 0 12px; }
.account-heading { font-size:15px; color:var(--v2-text); font-weight:650; }
.account-copy strong { font-size:13px; font-weight:400; color:var(--v2-muted); }
.profile-page .menu-list button { padding:8px 4px; grid-template-columns:24px minmax(0,1fr) auto 16px; min-height:54px; border-bottom:1px solid var(--hairline); }
.profile-page .menu-list .menu-icon { width:24px; height:24px; background:none; color:var(--v2-brand-strong); font-size:21px; }
</style>
