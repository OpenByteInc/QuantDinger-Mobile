<template>
  <div class="credits-page account-page">
    <van-nav-bar fixed placeholder safe-area-inset-top
      :title="$t('v2.profile.pointsMember')"
      :border="false"
      left-arrow
      @click-left="goBack"
    />

    <div class="balance-card">
      <div class="balance-heading">
        <span class="balance-label">{{ $t('profile.credits') }}</span>
        <button type="button" class="balance-history" @click="$refs.creditsHistory?.scrollIntoView({ block: 'start' })">{{ $t('profile.credits_log') }}<van-icon name="arrow" /></button>
      </div>
      <div class="balance-value">{{ formatCreditBalance(billing.credits) }}</div>
      <div class="balance-sub">
        <span v-if="isVip">{{ $t('profile.vip_active', { date: formatDate(billing.vip_expires_at) }) }}</span>
        <span v-else-if="billing.vip_expires_at">{{ $t('profile.vip_expired') }}</span>
        <span v-else>{{ $t('profile.vip_none') }}</span>
      </div>
    </div>

    <div v-if="topup.enabled" class="section custom-topup">
      <h2 class="section-title">{{ $t('creditTopup.title') }}</h2>
      <p class="section-description">{{ $t('creditTopup.hint') }}</p>
      <label for="topup-amount">{{ $t('creditTopup.amount') }}</label>
      <div v-if="topupPresets.length" class="topup-presets" role="group" :aria-label="$t('creditTopup.amount')">
        <button v-for="amount in topupPresets" :key="amount" type="button" :aria-pressed="Number(topupAmount) === amount" @click="topupAmount = String(amount)">{{ $t('creditTopup.currencySymbol') }}{{ amount }}</button>
      </div>
      <div class="topup-amount-field">
        <span aria-hidden="true">{{ $t('creditTopup.currencySymbol') }}</span>
        <input id="topup-amount" :value="topupAmount" type="text" inputmode="numeric" pattern="[0-9]*" :aria-invalid="topupAmount !== '' && !validTopup" @input="onTopupAmountInput">
      </div>
      <p class="section-description">{{ $t('creditTopup.range', { min: topup.min_usd, max: topup.max_usd }) }}</p>
      <div class="topup-preview" aria-live="polite"><span>{{ $t('creditTopup.receive') }}</span><strong>{{ formatCredits(topupCredits) }}</strong></div>
      <p class="section-description">{{ $t('creditTopup.rate', { rate: formatCredits(topup.credits_per_usd) }) }}</p>
      <van-button block type="primary" :disabled="!validTopup || loading || plansLoadError || stripeCreating || creatingOrder" @click="purchaseTopup">{{ $t('creditTopup.recharge') }}</van-button>
    </div>
    <div v-if="hasCreditPlans" class="product-tabs" role="group" :aria-label="$t('creditTopup.type')">
      <button type="button" :aria-pressed="productType === 'membership'" @click="productType = 'membership'">{{ $t('creditTopup.membership') }}</button>
      <button v-if="topup.enabled || hasCreditPlans" type="button" :aria-pressed="productType === 'credits'" @click="productType = 'credits'">{{ $t('creditTopup.title') }}</button>
    </div>
    <div v-if="productType === 'membership' || planItems.length" class="section plans-section">
      <h2 class="section-title">{{ $t(productType === 'credits' ? 'creditTopup.title' : 'membership.plansTitle') }}</h2>
      <p class="section-description">{{ $t(productType === 'credits' ? 'creditTopup.hint' : 'membership.plansDescription') }}</p>
      <div v-if="loading && !planItems.length" class="plans-loading">
        <van-loading size="22" />
        <span>{{ tr('profile.pay_loading_plans', '正在加载套餐…') }}</span>
      </div>
      <div v-else-if="plansLoadError" class="plans-error">
        <van-icon name="warning-o" />
        <span>{{ tr('profile.pay_load_failed', '套餐加载失败，请检查网络后重试') }}</span>
        <van-button size="small" plain @click="load">{{ $t('common.retry') }}</van-button>
      </div>
      <div v-else-if="planItems.length" class="plan-grid">
        <button
          v-for="plan in planItems"
          :key="plan.key"
          type="button"
          class="plan-card"
          :class="{ selected: selectedPlan?.key === plan.key }"
          :aria-pressed="selectedPlan?.key === plan.key"
          @click="selectedPlanKey = plan.key"
        >
          <span class="plan-selection" aria-hidden="true"><van-icon v-if="selectedPlan?.key === plan.key" name="success" /></span>
          <div class="plan-name">{{ plan.name }}<span v-if="plan.popular" class="plan-badge">{{ $t('profile.plan_recommended') }}</span></div>
          <div class="plan-price">
            <span class="amount">{{ planPrice(plan) }}</span>
          </div>
          <div v-if="plan.credits" class="plan-credits">{{ $t(plan.raw?.credits_monthly && !plan.raw?.credits_once ? 'membership.monthlyCredits' : 'membership.includedCredits', { count: formatCredits(plan.credits) }) }}</div>
          <div v-if="plan.description || plan.strategy_limit" class="plan-desc">
            <div v-if="plan.description">{{ plan.description }}</div>
            <div v-if="plan.strategy_limit">{{ $t('profile.plan_strategy_limit', { count: plan.strategy_limit }) }}</div>
          </div>
        </button>
      </div>
      <van-empty v-else :description="tr('profile.pay_no_plans', '暂无可购买套餐')" />
    </div>

    <div ref="creditsHistory" class="section credits-history">
      <div class="section-head">
        <span class="section-title">{{ $t('profile.credits_log') }}</span>
      </div>
      <div v-if="logLoading && !log.length" class="log-loading"><van-loading size="22" /></div>
      <div v-else-if="log.length" class="log-list" :class="{ 'is-loading': logLoading }">
        <div v-for="item in log" :key="item.id" class="log-row">
          <div class="col">
            <span class="name">{{ actionLabel(item.action) }}</span>
            <span class="sub">
              <span v-if="featureLabel(item.feature, item.action)">{{ featureLabel(item.feature, item.action) }}</span>
              <span v-if="visibleRemark(item.remark)" class="remark">{{ visibleRemark(item.remark) }}</span>
            </span>
            <span class="time">{{ formatTime(item.created_at) }}</span>
          </div>
          <div class="col-right">
            <div :class="['amount', Number(item.amount || 0) >= 0 ? 'up' : 'down']">
              {{ formatSigned(item.amount) }}
            </div>
            <div class="balance-tag">= {{ formatCreditBalance(item.balance_after) }}</div>
          </div>
        </div>
      </div>
      <van-empty v-else :description="$t('profile.credits_log_empty')" />
      <AppPagination
        v-if="logTotal > logPageSize"
        v-model="logPage"
        class="log-pagination"
        :total-items="logTotal"
        :items-per-page="logPageSize"
        :show-page-size="3"
        :disabled="logLoading"
        force-ellipses
        @change="loadCreditsLog"
      />
    </div>

    <div v-if="selectedPlan && !plansLoadError" class="purchase-bar">
      <div class="purchase-summary"><span>{{ selectedPlan.name }}</span><strong>{{ planPrice(selectedPlan) }}</strong></div>
      <van-button type="primary" :disabled="loading || stripeCreating || creatingOrder" @click="handlePurchase(selectedPlan)">{{ $t(productType === 'credits' ? 'creditTopup.recharge' : 'creditTopup.subscribe') }}<van-icon name="arrow" /></van-button>
    </div>

    <van-popup
      v-model:show="methodPickerVisible"
      position="bottom"
      round
      class="method-popup"
    >
      <div class="method-sheet">
        <div class="chain-head">
          <div class="chain-title">{{ tr('profile.pay_method_title', '选择支付方式') }}</div>
          <div class="chain-desc">{{ tr('profile.pay_method_desc', '选择稳定币或银行卡完成支付') }}</div>
          <button type="button" class="icon-close chain-close" :aria-label="$t('common.close')" @click="closeMethodPicker">
            <van-icon name="cross" />
          </button>
        </div>
        <div v-if="pendingPlan" class="checkout-plan"><span>{{ pendingPlan.name }}</span><strong>{{ planPrice(pendingPlan) }}</strong></div>
        <div class="method-list">
          <button v-for="method in availablePaymentMethods" :key="method.code" class="method-option" @click="choosePaymentMethod(method.code)">
            <span class="method-brand" :class="`brand-${method.code.toLowerCase()}`" aria-hidden="true">
              <img :src="paymentMethodLogo(method.code)" alt="" />
            </span>
            <span class="method-copy">
              <strong>{{ paymentMethodTitle(method.code) }}</strong>
              <small>{{ paymentMethodDescription(method.code) }}</small>
              <span v-if="method.code === 'STRIPE'" class="mobile-card-brands" aria-hidden="true">
                <span class="card-brand visa"><img :src="visaLogo" alt="" /></span>
                <span class="card-brand mastercard"><img :src="mastercardLogo" alt="" /></span>
                <span class="stripe-word">Stripe</span>
              </span>
            </span>
            <van-icon class="method-arrow" name="arrow" />
          </button>
          <van-empty v-if="!availablePaymentMethods.length" :description="tr('profile.pay_no_method', '该套餐暂未配置支付方式')" />
        </div>
      </div>
    </van-popup>

    <!-- Chain Picker Popup (v3.0.6+ parity with PC) -->
    <van-popup
      v-model:show="chainPickerVisible"
      position="bottom"
      round
      :close-on-click-overlay="!creatingOrder"
      class="chain-popup"
    >
      <div class="chain-sheet">
        <div class="chain-head">
          <div class="chain-title">{{ $t('profile.pay_pick_chain_title') }}</div>
          <div class="chain-desc">{{ $t('profile.pay_pick_chain_desc') }}</div>
          <button
            v-if="!creatingOrder"
            type="button"
            class="chain-close"
            :aria-label="$t('common.close')"
            @click="closeChainPicker"
          ><van-icon name="cross" /></button>
        </div>

        <div v-if="chainsLoading" class="chain-loading">
          <van-loading />
        </div>
        <div v-else-if="chainsLoadError" class="chain-error">
          <van-icon name="warning-o" />
          <span>{{ chainsLoadError }}</span>
        </div>
        <div v-else-if="!availableChains.length" class="chain-error">
          <van-icon name="warning-o" />
          <span>{{ tr('profile.pay_no_chains_currency', `No ${selectedCurrency} receiving address is configured`, { currency: selectedCurrency }) }}</span>
        </div>
        <div v-else class="chain-list">
          <button
            v-for="c in availableChains"
            :key="c.code"
            type="button"
            class="chain-option"
            :class="{ selected: selectedChain === c.code }"
            :aria-pressed="selectedChain === c.code"
            @click="selectedChain = c.code"
          >
            <div class="chain-row">
              <div class="chain-name">
                <van-icon name="link-o" />
                <span class="chain-label">{{ c.label }}</span>
                <span v-if="c.recommended" class="chain-tag recommended">{{ $t('profile.pay_recommended') }}</span>
              </div>
              <van-icon v-if="selectedChain === c.code" name="checked" class="picked-icon" />
            </div>
            <div class="chain-meta">
              <span class="meta-fee">
                {{ $t('profile.pay_typical_fee') }}: ≈ ${{ Number(c.typical_fee_usdt || 0).toFixed(Number(c.typical_fee_usdt || 0) < 0.01 ? 4 : 2) }}
              </span>
              <span v-if="c.address_prefix_hint" class="meta-addr">{{ c.address_prefix_hint }}</span>
            </div>
          </button>
        </div>

        <div class="chain-actions">
          <van-button :disabled="creatingOrder" block plain @click="closeChainPicker">
            {{ $t('common.cancel') }}
          </van-button>
          <van-button
            type="primary"
            block
            :disabled="!selectedChain || !availableChains.length"
            :loading="creatingOrder"
            @click="confirmChain"
          >{{ $t('profile.pay_continue_to_pay') }}</van-button>
        </div>
      </div>
    </van-popup>

    <!-- Stablecoin Pay Modal -->
    <van-popup
      v-model:show="payVisible"
      position="center"
      round
      :close-on-click-overlay="false"
      class="usdt-popup"
    >
      <div class="usdt-modal" v-if="order">
        <div class="usdt-head" :class="{ 'is-usdc': activeCurrency === 'USDC' }">
          <div class="usdt-logo">
            <img :src="paymentMethodLogo(activeCurrency)" alt="" />
          </div>
          <div class="usdt-head-text">
            <div class="usdt-title">{{ activeCurrency }} {{ tr('profile.pay_crypto_title', '支付') }}</div>
            <div class="usdt-desc">{{ tr('profile.pay_crypto_desc', `请通过 ${order.chain || 'TRC20'} 支付准确的 ${activeCurrency} 金额`, { chain: order.chain || 'TRC20', currency: activeCurrency }) }}</div>
          </div>
          <button type="button" class="icon-close usdt-close" :aria-label="$t('common.close')" @click="closePay">
            <van-icon name="cross" />
          </button>
        </div>

        <div :class="['usdt-status', statusClass]">
          <van-icon :name="statusIcon" />
          <span>{{ statusLabel }}</span>
        </div>

        <div class="usdt-qr">
          <div class="qr-frame" :class="{ confirmed: order.status === 'confirmed' }">
            <img v-if="qrDataUrl" :src="qrDataUrl" :alt="`${activeCurrency} QR`" />
          </div>
          <div class="qr-amount">
            <span class="num">{{ order.amount_usdt }}</span>
            <span class="cur">{{ activeCurrency }}</span>
          </div>
          <div class="qr-chain">{{ order.chain || 'TRC20' }}</div>
        </div>

        <div class="usdt-info">
          <div class="info-row">
            <div class="info-label">{{ $t('profile.pay_address') }}</div>
            <div class="info-value addr">
              <span>{{ order.address }}</span>
              <van-button size="mini" plain @click="copy(order.address)">{{ $t('profile.pay_copy_address') }}</van-button>
            </div>
          </div>
          <div class="info-row">
            <div class="info-label">{{ $t('profile.pay_amount') }}</div>
            <div class="info-value">
              <span>{{ order.amount_usdt }} {{ activeCurrency }}</span>
              <van-button size="mini" plain @click="copy(order.amount_usdt)">{{ $t('profile.pay_copy_amount') }}</van-button>
            </div>
          </div>
          <div v-if="order.expires_at" class="info-row">
            <div class="info-label">{{ $t('profile.pay_expire') }}</div>
            <div class="info-value sub">{{ formatDateTime(order.expires_at) }}</div>
          </div>
        </div>

        <div class="usdt-warn">
          <van-icon name="warning-o" />
          <span>{{ $t('profile.pay_warn') }}</span>
        </div>

        <div class="usdt-actions">
          <van-button
            v-if="order.status !== 'confirmed'"
            block
            plain
            :loading="refreshing"
            @click="refreshOrder"
          >{{ $t('profile.pay_refresh') }}</van-button>
          <van-button
            v-else
            block
            type="primary"
            @click="closePay"
          >{{ $t('profile.pay_done') }}</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script>
import { formatCreditBalance } from '@/utils/creditBalance'
import AppPagination from '@/components/AppPagination.vue'
import { showToast } from 'vant'
import QRCode from 'qrcode'
import { App as CapacitorApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { billingApi, userApi } from '@/api'
import tetherLogo from '@/assets/payment/tether.svg'
import usdcLogo from '@/assets/payment/usdc.svg'
import stripeLogo from '@/assets/payment/stripe.svg'
import visaLogo from '@/assets/payment/visa.svg'
import mastercardLogo from '@/assets/payment/mastercard.svg'

export default {
  components: { AppPagination },
  name: 'ProfileCredits',
  data() {
    return {
      billing: {
        credits: 0,
        is_vip: false,
        vip_expires_at: null
      },
      plans: {},
      productType: 'membership',
      topup: { enabled: false },
      topupAmount: 10,
      selectedPlanKey: null,
      paymentMethods: [],
      log: [],
      logPage: 1,
      logPageSize: 10,
      logTotal: 0,
      logTotalPages: 0,
      logLoading: false,
      loading: false,
      plansLoadError: false,

      payVisible: false,
      order: null,
      qrDataUrl: '',
      pollTimer: null,
      pollGeneration: 0,
      pollRequestInFlight: false,
      refreshing: false,
      stripeCreating: false,
      lastResumeRefreshAt: 0,
      stripeRefreshTimers: [],
      appStateListener: null,
      browserFinishedListener: null,

      /* Chain picker state (v3.0.6+ parity with PC billing flow) */
      chainPickerVisible: false,
      chainsLoading: false,
      chainsLoadError: '',
      availableChains: [],
      selectedChain: null,
      pendingPlan: null,
      creatingOrder: false,
      methodPickerVisible: false,
      selectedCurrency: 'USDT',
      visaLogo,
      mastercardLogo
    }
  },
  computed: {
    isVip() {
      if (!this.billing.vip_expires_at) return !!this.billing.is_vip
      const ts = new Date(this.billing.vip_expires_at).getTime()
      return !Number.isNaN(ts) && ts > Date.now()
    },
    hasCreditPlans() { return Object.values(this.plans).some(plan => plan.product_type === 'credits') },
    topupPresets() { return [10, 50, 100, 200, 500].filter(amount => amount >= this.topup.min_usd && amount <= this.topup.max_usd) },
    validTopup() {
      const amount = Number(this.topupAmount)
      return this.topup.enabled && /^\d+$/.test(String(this.topupAmount)) && Number.isSafeInteger(amount) && amount > 0 && amount >= this.topup.min_usd && amount <= this.topup.max_usd
    },
    topupCredits() { return this.validTopup ? Math.floor((Number(this.topupAmount) * Number(this.topup.credits_per_usd) + 1e-8) * 100) / 100 : 0 },
    selectedPlan() {
      return this.planItems.find(plan => plan.key === this.selectedPlanKey) || this.planItems.find(plan => plan.popular) || this.planItems[0] || null
    },
    planItems() {
      const map = this.plans || {}
      const entries = Object.entries(map)
      if (!entries.length) return []
      return entries
        .filter(([, value]) => (value.product_type || 'membership') === this.productType)
        .sort(([, a], [, b]) => Number(a?.sort_order || 0) - Number(b?.sort_order || 0))
        .map(([key, value]) => ({
          key,
          name: this.planName(key, value),
          price_usd: value?.price_usd,
          price_cny: value?.price_cny || value?.price,
          credits: value?.credits_once || value?.credits_monthly || value?.credits,
          vip_days: value?.duration_days || value?.vip_days,
          description: this.planDescription(key, value),
          strategy_limit: this.strategyLimit(value),
          popular: !!(value?.is_popular || value?.popular),
          raw: value
        }))
    },
    activeCurrency() {
      return this.order?.currency || this.selectedCurrency || 'USDT'
    },
    availablePaymentMethods() {
      const plan = this.pendingPlan?.raw
      return (this.paymentMethods || []).filter((method) => method.code !== 'STRIPE' || plan?.stripe_enabled)
    },
    statusLabel() {
      const s = this.order?.status
      const map = {
        pending: this.$t('profile.pay_status_pending'),
        paid: this.$t('profile.pay_status_paid'),
        confirmed: this.$t('profile.pay_status_confirmed'),
        expired: this.$t('profile.pay_status_expired'),
        failed: this.$t('profile.pay_status_failed'),
        cancelled: this.$t('profile.pay_status_expired')
      }
      return map[s] || s || '-'
    },
    statusClass() {
      const s = this.order?.status
      if (s === 'confirmed') return 'success'
      if (s === 'paid') return 'processing'
      if (['expired', 'failed', 'cancelled'].includes(s)) return 'error'
      return 'pending'
    },
    statusIcon() {
      const s = this.order?.status
      if (s === 'confirmed') return 'passed'
      if (s === 'paid') return 'refresh'
      if (['expired', 'failed', 'cancelled'].includes(s)) return 'close'
      return 'clock-o'
    }
  },
  mounted() {
    window.addEventListener('focus', this.handlePaymentResume)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    this.load()
    if (Capacitor.isNativePlatform?.()) this.bindNativePaymentResume()
    if (this.$route.query.payment === 'stripe_success') {
      showToast({ message: this.$t('profile.pay_stripe_success'), type: 'success' })
      this.scheduleStripeRefreshes()
      this.clearStripeReturnQuery()
    } else if (this.$route.query.payment === 'stripe_cancelled') {
      showToast({ message: this.$t('profile.pay_stripe_cancelled'), type: 'fail' })
      this.clearStripeReturnQuery()
    }
  },
  beforeUnmount() {
    this.stopPolling()
    this.clearStripeRefreshTimers()
    window.removeEventListener('focus', this.handlePaymentResume)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.appStateListener?.remove()
    this.browserFinishedListener?.remove()
  },
  methods: {
    formatCreditBalance,
    tr(key, fallback, params) {
      const translated = this.$t(key, params)
      return translated && translated !== key ? translated : fallback
    },
    paymentMethodTitle(code) {
      const titles = {
        USDT: this.$t('profile.pay_method_usdt_title'),
        USDC: this.$t('profile.pay_method_usdc_title'),
        STRIPE: this.$t('profile.pay_method_card_title')
      }
      return titles[code] || code
    },
    paymentMethodDescription(code) {
      const descriptions = {
        USDT: this.$t('profile.pay_method_usdt_desc'),
        USDC: this.$t('profile.pay_method_usdc_desc'),
        STRIPE: this.$t('profile.pay_method_card_desc')
      }
      return descriptions[code] || ''
    },
    paymentMethodLogo(code) {
      const logos = { USDT: tetherLogo, USDC: usdcLogo, STRIPE: stripeLogo }
      return logos[code] || stripeLogo
    },
    async bindNativePaymentResume() {
      // Older native shells may not expose every listener. Billing data must
      // still load even when one optional bridge event is unavailable.
      try {
        this.appStateListener = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) this.handlePaymentResume()
        })
      } catch (err) {
        console.warn('Native app-state listener is unavailable:', err)
      }
      try {
        this.browserFinishedListener = await Browser.addListener('browserFinished', () => {
          this.handlePaymentResume()
        })
      } catch (err) {
        console.warn('Native browser-finished listener is unavailable:', err)
      }
    },
    handleVisibilityChange() {
      if (document.visibilityState === 'visible') this.handlePaymentResume()
    },
    handlePaymentResume() {
      const now = Date.now()
      if (now - this.lastResumeRefreshAt < 1200) return
      this.lastResumeRefreshAt = now
      this.load()
    },
    scheduleStripeRefreshes() {
      this.clearStripeRefreshTimers()
      this.stripeRefreshTimers = [1500, 5000].map((delay) => window.setTimeout(() => this.load(), delay))
    },
    clearStripeRefreshTimers() {
      this.stripeRefreshTimers.forEach((timer) => window.clearTimeout(timer))
      this.stripeRefreshTimers = []
    },
    clearStripeReturnQuery() {
      const query = { ...this.$route.query }
      delete query.payment
      delete query.session_id
      this.$router.replace({ path: this.$route.path, query }).catch(() => {})
    },
    goBack() {
      if (window.history.length > 1) this.$router.back()
      else this.$router.replace('/profile')
    },
    planName(key, value) {
      if (value?.product_type === 'credits') return value.name || key
      return this.tr(`profile.plan_${key}_name`, value?.name || value?.title || key)
    },
    planDescription(key, value) {
      if (value?.product_type === 'credits') return value.description || this.$t('creditTopup.hint')
      return this.tr(`profile.plan_${key}_desc`, value?.description || value?.subtitle || '')
    },
    strategyLimit(value) {
      if (value?.product_type === 'credits') return null
      const limit = Number(value?.strategy_limit)
      return Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : null
    },
    async load() {
      this.loading = true
      this.logLoading = true
      this.plansLoadError = false
      try {
        const [profileRes, plansRes, logRes] = await Promise.allSettled([
          userApi.getProfile(),
          billingApi.getPlans(),
          userApi.getMyCreditsLog({ page: 1, page_size: this.logPageSize })
        ])
        if (profileRes.status === 'fulfilled' && profileRes.value?.data?.billing) {
          this.billing = { ...this.billing, ...profileRes.value.data.billing }
        }
        if (plansRes.status === 'fulfilled' && plansRes.value?.data) {
          const d = plansRes.value.data
          this.topup = d.topup || { enabled: false }
          if (this.topup.enabled && !this.validTopup) this.topupAmount = this.topup.min_usd
          this.plans = d.plans || {}
          this.paymentMethods = d.payment_methods || []
          if (d.billing) this.billing = { ...this.billing, ...d.billing }
        } else {
          this.plansLoadError = true
        }
        if (logRes.status === 'fulfilled' && logRes.value?.data) {
          this.applyCreditsLog(logRes.value.data)
        } else {
          this.log = []
          this.logPage = 1
          this.logTotal = 0
          this.logTotalPages = 0
        }
      } catch (err) {
        this.plansLoadError = true
        console.error('Load credits data failed:', err)
      } finally {
        this.loading = false
        this.logLoading = false
      }
    },
    applyCreditsLog(data = {}) {
      this.log = data.items || data.list || []
      this.logPage = Number(data.page || 1)
      this.logTotal = Number(data.total || 0)
      this.logTotalPages = Number(data.total_pages || 0)
    },
    async loadCreditsLog(page = 1) {
      if (this.logLoading) return
      this.logLoading = true
      try {
        const res = await userApi.getMyCreditsLog({ page, page_size: this.logPageSize })
        this.applyCreditsLog(res.data || {})
      } catch (err) {
        console.error('Load credits log failed:', err)
      } finally {
        this.logLoading = false
      }
    },
    /**
     * Step 1 of the v3.0.6+ purchase flow: open the chain picker.
     * We re-fetch the chain list each time so newly-enabled chains on
     * the backend show up without a refresh, mirroring PC behaviour.
     */
    onTopupAmountInput(event) {
      const value = event.target.value
      if (/^\d*$/.test(value)) this.topupAmount = value
      else event.target.value = String(this.topupAmount)
    },
    purchaseTopup() {
      if (!this.validTopup) return
      this.handlePurchase({ key: 'credits_custom', name: this.$t('creditTopup.title'), price_usd: Number(this.topupAmount), amount_usd: String(Number(this.topupAmount)), raw: this.topup })
    },
    handlePurchase(plan) {
      if (!plan || this.loading || this.plansLoadError || this.creatingOrder || this.stripeCreating) return
      this.pendingPlan = plan
      this.methodPickerVisible = true
    },
    planPrice(plan) {
      const currency = plan.price_usd != null ? 'USD' : 'CNY'
      const amount = Number(plan.price_usd ?? plan.price_cny ?? 0)
      return new Intl.NumberFormat(this.$i18n.locale, { style: 'currency', currency, currencyDisplay: 'code' }).format(amount)
    },
    closeMethodPicker() {
      this.methodPickerVisible = false
      this.pendingPlan = null
    },
    async choosePaymentMethod(method) {
      if (this.stripeCreating || this.creatingOrder) return
      this.methodPickerVisible = false
      if (method === 'STRIPE') {
        const isNative = Capacitor.isNativePlatform?.()
        const checkoutWindow = isNative ? null : window.open('about:blank', '_blank')
        if (!isNative && !checkoutWindow) {
          this.pendingPlan = null
          showToast({ message: this.$t('profile.pay_stripe_popup_blocked'), type: 'fail' })
          return
        }
        if (checkoutWindow) checkoutWindow.opener = null
        const planKey = this.pendingPlan?.key
        const amountUsd = this.pendingPlan?.amount_usd
        this.pendingPlan = null
        this.stripeCreating = true
        try {
          const res = await billingApi.createStripeCheckout(planKey, amountUsd)
          if (res?.code === 1 && res?.data?.checkout_url) {
            if (isNative) {
              await Browser.open({ url: res.data.checkout_url, presentationStyle: 'fullscreen' })
            } else if (!checkoutWindow.closed) {
              checkoutWindow.location.replace(res.data.checkout_url)
            } else {
              showToast({ message: this.$t('profile.pay_stripe_popup_blocked'), type: 'fail' })
            }
            return
          }
          checkoutWindow?.close()
          showToast({ message: res?.msg || this.$t('profile.pay_create_fail'), type: 'fail' })
        } catch (err) {
          checkoutWindow?.close()
          showToast({ message: err?.response?.data?.msg || this.$t('profile.pay_create_fail'), type: 'fail' })
        } finally {
          this.stripeCreating = false
        }
        return
      }
      this.selectedCurrency = method
      this.selectedChain = null
      this.availableChains = []
      this.chainsLoadError = ''
      this.chainsLoading = true
      this.chainPickerVisible = true
      try {
        const res = await billingApi.listCryptoChains(method)
        if (res?.code === 1 && Array.isArray(res?.data?.chains)) {
          this.availableChains = res.data.chains
          const rec = this.availableChains.find((c) => c.recommended)
          this.selectedChain = (rec || this.availableChains[0] || {}).code || null
        } else {
          this.chainsLoadError = res?.msg || this.$t('profile.pay_chain_load_fail')
        }
      } catch (err) {
        this.chainsLoadError = err?.response?.data?.msg || this.$t('profile.pay_chain_load_fail')
      } finally {
        this.chainsLoading = false
      }
    },
    closeChainPicker() {
      if (this.creatingOrder) return
      this.chainPickerVisible = false
      this.pendingPlan = null
      this.selectedChain = null
    },
    async confirmChain() {
      if (!this.pendingPlan || !this.selectedChain) return
      this.creatingOrder = true
      try {
        const res = await billingApi.createCryptoOrder(this.pendingPlan.key, this.selectedChain, this.selectedCurrency, this.pendingPlan.amount_usd)
        if (res?.code === 1 && res?.data) {
          this.order = res.data
          this.chainPickerVisible = false
          this.pendingPlan = null
          this.payVisible = true
          if (res.data.reused) {
            showToast({ message: this.$t('profile.pay_reused_hint'), type: 'success' })
          }
          await this.generateQr()
          this.startPolling()
        } else {
          showToast({ message: res?.msg || this.$t('profile.pay_create_fail'), type: 'fail' })
        }
      } catch (err) {
        const msg = err?.response?.data?.msg || this.$t('profile.pay_create_fail')
        showToast({ message: msg, type: 'fail' })
      } finally {
        this.creatingOrder = false
      }
    },
    async generateQr() {
      if (!this.order) return
      // PC parity: prefer payment_uri (EIP-681 / Solana Pay / tron:) so
      // mobile wallets can auto-fill both recipient and amount. Fall
      // back to raw address so legacy wallets still scan.
      const qrText = this.order.payment_uri || this.order.address
      if (!qrText) return
      try {
        this.qrDataUrl = await QRCode.toDataURL(qrText, {
          width: 220,
          margin: 1,
          color: { dark: '#181818', light: '#ffffff' }
        })
      } catch {
        this.qrDataUrl = ''
      }
    },
    startPolling() {
      this.stopPolling()
      this.pollTimer = setInterval(() => {
        this.refreshOrder(true)
      }, 5000)
    },
    stopPolling() {
      this.pollGeneration += 1
      if (this.pollTimer) {
        clearInterval(this.pollTimer)
        this.pollTimer = null
      }
    },
    async refreshOrder(isPolling = false) {
      if (!this.order?.order_id || this.pollRequestInFlight) return
      const generation = this.pollGeneration
      const orderId = this.order.order_id
      this.pollRequestInFlight = true
      if (!isPolling) this.refreshing = true
      try {
        const res = await billingApi.getCryptoOrder(orderId, true)
        if (res?.code === 1 && res?.data) {
          if (generation !== this.pollGeneration || this.order?.order_id !== orderId) return
          this.order = res.data
          const status = this.order.status
          if (status === 'confirmed') {
            showToast({ message: this.$t('profile.pay_success_tip'), type: 'success' })
            this.stopPolling()
            await this.load()
          } else if (['expired', 'failed', 'cancelled'].includes(status)) {
            this.stopPolling()
          }
        }
      } catch {
        /* ignore */
      } finally {
        this.pollRequestInFlight = false
        this.refreshing = false
      }
    },
    closePay() {
      this.payVisible = false
      this.stopPolling()
      this.order = null
      this.qrDataUrl = ''
    },
    async copy(text) {
      try {
        const t = String(text || '')
        if (!t) return
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(t)
        } else {
          const input = document.createElement('textarea')
          input.value = t
          document.body.appendChild(input)
          input.select()
          document.execCommand('copy')
          document.body.removeChild(input)
        }
        showToast({ message: this.$t('profile.pay_copied'), type: 'success' })
      } catch {
        /* ignore */
      }
    },
    actionLabel(action) {
      const key = `profile.action_${String(action || '').toLowerCase()}`
      const fallbackMap = {
        recharge: 'profile.action_recharge',
        consume: 'profile.action_consume',
        register_bonus: 'profile.action_register_bonus',
        referral_bonus: 'profile.action_referral_bonus',
        admin_adjust: 'profile.action_admin_adjust',
        refund: 'profile.action_refund',
        membership_bonus: 'profile.action_membership_bonus',
        membership_monthly: 'profile.action_membership_monthly',
        credits_topup: 'creditTopup.title',
        membership_purchase: 'profile.action_membership_purchase',
        vip_grant: 'profile.action_vip_grant',
        vip_revoke: 'profile.action_vip_revoke'
      }
      const mapped = fallbackMap[String(action || '').toLowerCase()] || key
      const text = this.$t(mapped)
      return text === mapped ? (action || '-') : text
    },
    featureLabel(feature, action) {
      const value = String(feature || '').trim()
      if (!value || value.toLowerCase() === String(action || '').trim().toLowerCase()) return ''
      if (value.toLowerCase() === 'ai_tokens') return this.$t('profile.action_ai_tokens')
      const key = `audit.features.${value.toLowerCase()}`
      return this.$te(key) ? this.$t(key) : value
    },
    visibleRemark(value) {
      const remark = String(value || '').trim()
      return /^AI token (reservation|release)$/i.test(remark) ? '' : remark
    },
    formatCredits(value) {
      return new Intl.NumberFormat('en-US').format(Number(value || 0))
    },
    formatDate(value) {
      if (!value) return '-'
      const d = new Date(value)
      if (Number.isNaN(d.getTime())) return '-'
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    },
    formatDateTime(value) {
      if (!value) return ''
      const d = new Date(value)
      if (Number.isNaN(d.getTime())) return ''
      return d.toLocaleString()
    },
    formatTime(value) {
      if (!value) return '-'
      const d = new Date(value)
      if (Number.isNaN(d.getTime())) return '-'
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    },
    formatSigned(value) {
      const num = Number(value || 0)
      const sign = num > 0 ? '+' : ''
      return `${sign}${num}`
    }
  }
}
</script>

<style scoped>
.credits-page {
  min-height: 100vh;
  padding: 0 0 calc(112px + var(--safe-area-bottom, 0px));
}

.balance-card { margin: 16px var(--page-gutter) 24px; padding: 16px; border-radius: 12px; background: var(--surface-raised); border: 1px solid var(--border); color: var(--text); }
.balance-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.balance-label { font-size: 12px; color: var(--text-2); }
.balance-history { display: inline-flex; align-items: center; gap: 4px; padding: 4px 0; border: 0; background: transparent; color: var(--text-2); font-size: 12px; }
.balance-value { margin-top: 4px; font-size: 28px; line-height: 1.3; font-weight: 600; color: var(--text); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.balance-sub { margin-top: 4px; font-size: 12px; color: var(--text-2); }
.section { margin: 0 var(--page-gutter) 24px; }
.section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { margin: 0 0 8px; font-size: 18px; font-weight: 600; color: var(--text); }
.section-description { margin: 0 0 16px; font-size: 13px; color: var(--text-2); line-height: 1.6; }
.section-head .section-title { margin-bottom: 0; }
.plans-loading,.plans-error { min-height: 108px; padding: 20px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-elevated); color: var(--text-2); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; font-size: 13px; }
.plans-error > i { color: var(--warn); font-size: 22px; }
.plan-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.plan-card { width: 100%; min-width: 0; position: relative; padding: 16px; display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; column-gap: 12px; row-gap: 6px; border-radius: 12px; background: var(--bg-elevated); border: 1px solid var(--border); cursor: pointer; color: inherit; font: inherit; text-align: left; appearance: none; }
.plan-card:active { background: var(--surface-raised); }
.plan-card:focus-visible { outline: 2px solid var(--accent-ink); outline-offset: 2px; }
.plan-card.selected { border-color: var(--action-color); background: color-mix(in srgb, var(--accent) 7%, var(--bg-elevated)); box-shadow: inset 0 0 0 1px var(--action-color); }
.plan-selection { grid-column: 1; grid-row: 1 / span 3; align-self: start; display: grid; place-items: center; width: 20px; height: 20px; margin-top: 2px; border: 1px solid var(--border-strong); border-radius: 50%; color: var(--text-on-action); font-size: 13px; }
.selected .plan-selection { border-color: var(--action-color); background: var(--action-color); }
.plan-name { grid-column: 2; grid-row: 1; align-self: center; font-size: 15px; font-weight: 600; color: var(--text); line-height: 1.5; overflow-wrap: anywhere; }
.plan-badge { display: inline-block; margin-left: 6px; padding: 2px 4px; border-radius: 4px; background: var(--action-color); color: var(--text-on-action); font-size: 11px; font-weight: 500; }
.plan-price { grid-column: 3; grid-row: 1; align-self: center; color: var(--text); white-space: nowrap; font-variant-numeric: tabular-nums; }
.plan-price .amount { font-size: 17px; font-weight: 600; }
.plan-credits { grid-column: 2 / -1; font-size: 13px; color: var(--accent-ink); line-height: 1.5; font-weight: 500; }
.plan-desc { grid-column: 2 / -1; font-size: 12px; color: var(--text-2); line-height: 1.6; overflow-wrap: anywhere; }
.credits-history { padding-top: 8px; scroll-margin-top: calc(64px + var(--safe-area-top, 0px)); }
.purchase-bar { position: fixed; z-index: 90; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 16px; width: 100%; max-width: 520px; margin: 0 auto; padding: 12px 16px calc(12px + var(--safe-area-bottom, 0px)); border-top: 1px solid var(--border); background: var(--bg-elevated); }
.purchase-summary { flex: 1; min-width: 0; display: grid; gap: 4px; }
.purchase-summary span { color: var(--text-2); font-size: 12px; overflow-wrap: anywhere; }
.purchase-summary strong { font-size: 20px; font-weight: 600; line-height: 1.3; font-variant-numeric: tabular-nums; }
.purchase-bar .van-button { flex: 0 0 auto; min-width: 136px; height: 44px; }
.purchase-bar .van-icon { margin-left: 8px; }
.product-tabs { display: flex; gap: 8px; margin: 16px; }
.product-tabs button { flex: 1; min-height: 44px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-raised); color: var(--text-2); font: inherit; }
.product-tabs button[aria-pressed="true"] { color: var(--accent); border-color: var(--accent); }
.custom-topup label { display: block; margin: 16px 0 8px; color: var(--text); }
.topup-presets { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.topup-presets button { flex: 1; min-width: 44px; min-height: 44px; padding: 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-raised); color: var(--text-2); font: inherit; font-variant-numeric: tabular-nums; cursor: pointer; }
.topup-presets button[aria-pressed="true"] { color: var(--accent); border-color: var(--accent); background: var(--accent-soft); }
.topup-presets button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.custom-topup input { width: 100%; min-height: 48px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-raised); color: var(--text); font: inherit; box-sizing: border-box; }
.topup-amount-field { position: relative; }
.topup-amount-field > span { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-2); pointer-events: none; }
.topup-amount-field input { padding-left: 30px; }
.topup-preview { display: grid; gap: 8px; margin-top: 20px; color: var(--text-2); }
.topup-preview strong { color: var(--text); font-size: 28px; font-variant-numeric: tabular-nums; }
.checkout-plan { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 12px; padding: 12px; border: 1px solid var(--border); border-radius: 8px; color: var(--text); background: var(--surface-raised); font-size: 14px; }
.checkout-plan strong { white-space: nowrap; font-weight: 600; font-variant-numeric: tabular-nums; }
@media (max-width: 360px) {
  .plan-card { padding: 12px; column-gap: 8px; }
  .plan-price { grid-column: 2 / -1; grid-row: 2; }
  .plan-selection { grid-row: 1 / span 4; }
  .purchase-bar { gap: 8px; }
  .purchase-bar .van-button { min-width: 120px; padding: 0 12px; }
  .purchase-summary strong { font-size: 18px; }
}
.log-list {
  border-radius: var(--radius);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  padding: 4px 14px;
}
.log-list.is-loading { opacity: .55; pointer-events: none; }
.log-loading { min-height: 132px; display: grid; place-items: center; }
.log-pagination { margin-top: 12px; }
.log-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0;
  gap: 12px;
  border-top: 1px solid var(--hairline);
}
.log-row:first-child { border-top: none; }
.col {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.col-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sub {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  gap: 6px;
}
.sub .remark {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 160px;
}
.time {
  font-size: 12px;
  color: var(--text-4);
}
.amount {
  font-family: var(--font-display);
  font-optical-sizing: auto;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.amount.up { color: var(--up); }
.amount.down { color: var(--down); }
.balance-tag {
  font-size: 12px;
  color: var(--text-4);
}

.method-popup {
  background: var(--bg-elevated) !important;
  color: var(--text);
  bottom: var(--shell-tabbar-height, calc(62px + var(--safe-area-bottom, 0px))) !important;
}
.method-sheet { position: relative; padding: 18px 16px calc(18px + var(--safe-area-bottom, 0px)); }
.method-list { display: grid; gap: 10px; }
.method-option {
  width: 100%;
  min-height: 84px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-raised);
  color: var(--text);
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr) 20px;
  align-items: center;
  gap: 12px;
  text-align: left;
  font: inherit;
  box-shadow: 0 4px 14px rgba(15, 23, 42, .04);
}
.method-option:active { border-color: var(--accent); background: var(--accent-soft); }
.method-option:focus-visible,
.chain-option:focus-visible,
.icon-close:focus-visible,
.chain-close:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.method-brand {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-soft);
  box-shadow: inset 0 0 0 1px var(--hairline);
}
.method-brand img { width: 27px; height: 27px; display: block; }
.method-brand.brand-usdt { background: #26a17b; box-shadow: none; }
.method-brand.brand-usdc { background: #2775ca; box-shadow: none; }
.method-brand.brand-stripe { background: #635bff; box-shadow: none; }
.method-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.method-copy strong { color: var(--text); font-size: 14px; line-height: 1.35; }
.method-copy small { color: var(--text-2); font-size: 12px; line-height: 1.4; }
.method-arrow { color: var(--text-4); }
.mobile-card-brands { display: flex; align-items: center; gap: 5px; margin-top: 4px; min-height: 18px; }
.card-brand {
  width: 30px;
  height: 18px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.card-brand img { width: 20px; height: 12px; display: block; }
.card-brand.visa { background: #1434cb; }
.card-brand.mastercard { background: #eb001b; }
.stripe-word { margin-left: 2px; color: #7d75ff; font-size: 12px; font-weight: 600; letter-spacing: -.02em; }

/* Chain picker (v3.0.6+) */
.chain-popup {
  background: var(--bg-elevated) !important;
  color: var(--text);
  bottom: var(--shell-tabbar-height, calc(62px + var(--safe-area-bottom, 0px))) !important;
  max-height: calc(100vh - var(--shell-tabbar-height, calc(62px + var(--safe-area-bottom, 0px))) - 24px);
}
.chain-sheet {
  padding: 18px 16px calc(18px + var(--safe-area-bottom, 0px));
  position: relative;
}
.chain-head { margin-bottom: 14px; }
.chain-title { font-size: 16px; font-weight: 600; color: var(--text); }
.chain-desc { margin-top: 4px; font-size: 12px; color: var(--text-2); }
.chain-close {
  position: absolute;
  top: 7px;
  right: 8px;
  width: 44px;
  height: 44px;
  font-size: 20px;
  color: var(--text-2);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}
.chain-loading,
.chain-error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px 12px;
  color: var(--text-2);
  font-size: 13px;
}
.chain-error {
  color: var(--warn);
}
.chain-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: min(44vh, 360px);
  overflow-y: auto;
  padding-bottom: 2px;
}
.chain-option {
  width: 100%;
  min-height: 68px;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--surface-raised);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: all 0.2s;
  color: inherit;
  font: inherit;
  text-align: left;
  appearance: none;
}
.chain-option.selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.chain-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.chain-name {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text);
  font-weight: 600;
  font-size: 14px;
}
.chain-tag {
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
}
.chain-tag.recommended {
  color: var(--up);
  background: var(--up-soft);
}
.picked-icon {
  color: var(--accent-ink);
  font-size: 18px;
}
.chain-meta {
  margin-top: 8px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-2);
}
.meta-addr {
  font-family: ui-monospace, Menlo, Consolas, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 60%;
}
.chain-actions {
  margin-top: 16px;
  display: flex;
  gap: 10px;
  position: sticky;
  bottom: 0;
  z-index: 2;
  padding-top: 10px;
  background: var(--bg-elevated);
}
.chain-actions :deep(.van-button) { border-radius: 12px; }

/* USDT popup */
.usdt-popup {
  width: calc(100% - 24px);
  max-width: 420px;
  max-height: calc(100dvh - var(--shell-tabbar-height, calc(62px + var(--safe-area-bottom, 0px))) - 24px);
  background: var(--bg-elevated) !important;
  color: var(--text);
  overflow-y: auto;
  border: 1px solid var(--border);
}
.usdt-modal {
  padding: 20px 18px calc(18px + var(--safe-area-bottom, 0px));
  color: var(--text);
}
.usdt-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--hairline);
}
.usdt-logo {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #26a17b;
  border-radius: 50%;
  flex-shrink: 0;
}
.usdt-head.is-usdc .usdt-logo { background: #2775ca; }
.usdt-logo img { width: 23px; height: 23px; display: block; }
.usdt-head-text { flex: 1; min-width: 0; }
.usdt-title { font-size: 15px; font-weight: 600; color: var(--text); }
.usdt-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.45;
}
.usdt-close {
  width: 44px;
  height: 44px;
  margin: -8px -10px 0 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: var(--text-2);
  padding: 0;
}

.usdt-status {
  margin: 14px 0;
  padding: 10px 12px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
}
.usdt-status.pending { background: var(--warn-soft); color: var(--warn); }
.usdt-status.processing { background: var(--c-blue-soft); color: var(--c-blue); }
.usdt-status.success { background: var(--up-soft); color: var(--up); }
.usdt-status.error { background: var(--down-soft); color: var(--down); }

.usdt-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 14px;
}
.qr-frame {
  padding: 10px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid var(--border);
  transition: all 0.3s;
}
.qr-frame.confirmed {
  border-color: var(--up);
  box-shadow: 0 0 0 4px var(--up-soft);
}
.qr-frame img {
  width: 180px;
  height: 180px;
  display: block;
}
.qr-amount {
  margin-top: 10px;
  font-weight: 600;
  color: var(--c-amber);
  font-variant-numeric: tabular-nums;
}
.qr-amount .num { font-size: 22px; }
.qr-amount .cur { font-size: 12px; margin-left: 4px; color: var(--text-2); letter-spacing: 0.06em; }
.qr-chain {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
  letter-spacing: 0.04em;
}

.usdt-info {
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
}
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-top: 1px solid var(--hairline);
}
.info-row:first-child { border-top: none; }
.info-label {
  font-size: 12px;
  color: var(--text-3);
  letter-spacing: 0.04em;
}
.info-value {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text);
  max-width: 70%;
}
.info-value.addr span {
  font-family: ui-monospace, Menlo, Consolas, monospace;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 130px;
}
.info-value :deep(.van-button) {
  min-width: 44px;
  min-height: 36px;
}
.info-value.sub { color: var(--text-2); }

.usdt-warn {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--warn-soft);
  border: 1px solid transparent;
  color: var(--warn);
  font-size: 12px;
  line-height: 1.5;
  display: flex;
  gap: 8px;
  align-items: flex-start;
}

.usdt-actions {
  position: sticky;
  bottom: 0;
  z-index: 2;
  margin-top: 16px;
  padding-top: 10px;
  background: var(--bg-elevated);
}
</style>
