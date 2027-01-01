<template>
  <div class="detail-page">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="$t(isStrategyAsset ? 'market_design.strategy_detail' : 'market_design.indicator_detail')" left-arrow @click-left="$router.back()" />

    <van-loading v-if="loading" class="loading" vertical>{{ $t('common.loading') }}</van-loading>

    <van-empty v-else-if="!indicator" :description="$t('audit.loadFailed')"><van-button @click="load">{{ $t('common.retry') }}</van-button></van-empty>
    <template v-else-if="indicator">
      <div class="hero">
        <div class="hero-main">
          <div class="hero-copy">
            <h1 class="hero-title">{{ indicator.name }}</h1>
            <div class="hero-meta">
              <van-tag :type="indicator.pricing_type === 'paid' ? 'warning' : 'success'" plain>
                {{ indicator.pricing_type === 'paid' ? $t('market.filter_paid') : $t('market.filter_free') }}
              </van-tag>
              <span v-if="isVipFree" class="vip-free-pill">
                <van-icon name="gem-o" />
                {{ $t('market.vip_free') }}
              </span>
              <span class="meta" :class="{ 'rated': Number(indicator.avg_rating) > 0 }">
                <van-icon name="star" /> {{ Number(indicator.avg_rating) > 0 ? Number(indicator.avg_rating).toFixed(1) : '—' }}
              </span>
              <span class="meta">
                <van-icon name="cart-o" /> {{ indicator.purchase_count || 0 }}
              </span>
              <span class="meta asset-meta">{{ assetLabel }}</span>
            </div>
          </div>
          <div v-if="isStrategyAsset" class="hero-score">
            <strong>{{ formatScore(performance?.score || indicator.score) }}</strong>
            <span>{{ $t('market.score_short') }}</span>
          </div>
        </div>
        <div class="publisher-meta">
          <span><van-icon name="manager-o" /> {{ authorName }}</span>
          <span><van-icon name="clock-o" /> {{ $t('market.published_at') }} {{ formatDate(indicator.created_at) || '-' }}</span>
          <span><van-icon name="eye-o" /> {{ $t('market.views') }} {{ indicator.view_count || 0 }}</span>
        </div>
        <div v-if="isStrategyAsset" class="hero-kpis">
          <div v-for="metric in headlineMetrics" :key="metric.key" class="hero-kpi">
            <span>{{ metric.label }}</span>
            <strong :class="metric.tone">{{ metric.value }}</strong>
          </div>
        </div>
      </div>

      <figure v-if="!isStrategyAsset && indicator.preview_image && !previewFailed" class="indicator-preview">
        <img v-indicator-preview="indicator.preview_image" :alt="$t('market_design.preview')" @error="previewFailed = true" />
        <figcaption>{{ $t('market_design.preview') }}</figcaption>
      </figure>

      <div class="card">
        <div class="card-title">{{ $t(isStrategyAsset ? 'market.detail_about_strategy' : 'market.detail_about_indicator') }}</div>
        <p class="desc">{{ indicator.description || '-' }}</p>
      </div>

      <section v-if="isStrategyAsset && (strategyContract || bindingMode === 'parameterized')" class="contract-section">
        <div class="contract-title-row">
          <div class="card-title">{{ $t('market.strategy_contract') }}</div>
          <span v-if="bindingMode !== 'unknown'" class="contract-badge binding">{{ bindingModeLabel }}</span>
        </div>
        <div v-if="strategyContractItems.length" class="contract-grid">
          <div v-for="item in strategyContractItems" :key="item.key" class="contract-item">
            <span>{{ item.label }}</span>
            <strong>{{ item.value }}</strong>
          </div>
        </div>
        <div v-if="hasStrategyContractMetadata" class="contract-logic">
          <div v-if="strategySignals.length">
            <span>{{ $t('market.contract_signals') }}</span>
            <div class="tag-row">
              <span v-for="name in strategySignals" :key="name" class="mini-tag">{{ name }}</span>
            </div>
          </div>
          <div v-if="(strategyContract.data_fields || []).length">
            <span>{{ $t('market.contract_data') }}</span>
            <div class="tag-row">
              <span v-for="name in strategyContract.data_fields || []" :key="name" class="mini-tag">{{ String(name).toUpperCase() }}</span>
            </div>
          </div>
        </div>
        <div v-if="strategyParameters.length" class="parameter-list">
          <div class="parameter-heading">{{ $t('market.contract_parameters') }}</div>
          <div v-for="parameter in strategyParameters" :key="parameter.name" class="parameter-row">
            <div><strong>{{ parameterLabel(parameter) }}</strong><code>{{ parameter.name }}</code></div>
            <span>{{ $t('market.parameter_default') }} <b>{{ formatContractValue(parameter.default, parameter.type) }}</b></span>
            <span>{{ $t('market.parameter_range') }} <b>{{ formatParameterRange(parameter) }}</b></span>
          </div>
        </div>
        <van-button
          v-if="isPurchased && bindingMode === 'parameterized' && strategyRoute"
          class="adaptation-link"
          plain round block
          :disabled="syncing || adapting || checkingCompatibility"
          @click="openAdaptation"
        >{{ $t('market.adaptation_title') }}</van-button>
      </section>

      <div v-if="isStrategyAsset && performance" class="card performance-card">
        <div class="card-head">
          <div>
            <div class="card-title">{{ $t('market.detail_performance') }}</div>
            <p v-if="bestRunText" class="card-subtitle">{{ bestRunText }}</p>
          </div>
          <span class="sample-pill">{{ $t('market.sample_size_short') }} {{ performance.sample_size || 0 }}</span>
        </div>
        <div v-if="curvePoints" class="curve-panel">
          <div class="curve-head">
            <span>{{ $t('market.equity_curve') }}</span>
            <strong :class="valueTone(performance.total_return)">
              {{ formatPercent(performance.total_return, true) }}
            </strong>
          </div>
          <svg class="equity-svg" viewBox="0 0 320 96" preserveAspectRatio="none" aria-hidden="true">
            <path class="curve-area" :d="curveAreaPath" />
            <polyline class="curve-line" :points="curvePoints" />
          </svg>
        </div>
        <div class="perf-grid rich">
          <div v-for="metric in performanceMetrics" :key="metric.key" class="perf-item">
            <span class="label">{{ metric.label }}</span>
            <span :class="['value', metric.tone]">{{ metric.value }}</span>
          </div>
        </div>
      </div>

      <div v-if="applicableTags.length" class="card">
        <div class="card-title">{{ $t('market.applicability') }}</div>
        <div class="tag-row">
          <span v-for="tag in applicableTags" :key="tag" class="mini-tag">{{ tag }}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          {{ $t('market.detail_reviews') }}
          <span class="reviews-total">({{ comments.total || 0 }})</span>
        </div>
        <div v-if="canReview" class="review-composer">
          <div class="review-composer-head">
            <div>
              <strong>{{ $t('market.review_yours') }}</strong>
              <span>{{ $t(myComment ? 'market.review_edit_hint' : 'market.review_new_hint') }}</span>
            </div>
            <span v-if="myComment" class="review-edit-badge">{{ $t('market.review_editing') }}</span>
          </div>
          <div class="review-rating-row">
            <span>{{ $t('market.review_score') }}</span>
            <van-rate v-model="reviewRating" :size="22" :gap="5" />
          </div>
          <van-field
            v-model="reviewContent"
            type="textarea"
            rows="3"
            autosize
            maxlength="500"
            show-word-limit
            :placeholder="$t('market.review_placeholder')"
          />
          <van-button
            type="primary"
            round
            block
            :loading="reviewSubmitting"
            @click="submitReview"
          >{{ $t(myComment ? 'market.review_update' : 'market.review_submit') }}</van-button>
        </div>
        <van-loading v-if="commentsLoading && !comments.items.length" size="18" class="comments-loading" />
        <div v-else-if="!comments.items.length" class="comments-empty">
          {{ $t('market.reviews_empty') }}
        </div>
        <template v-else>
          <div v-for="c in comments.items" :key="c.id" class="comment">
            <div class="comment-head">
              <span class="author">{{ c.user?.nickname || c.user?.username || c.nickname || c.username || c.user_id || '--' }}</span>
              <van-rate :model-value="Number(c.rating || 0)" readonly size="12" />
            </div>
            <p class="content">{{ c.content }}</p>
            <span v-if="c.created_at" class="comment-time">{{ formatDate(c.created_at) }}</span>
          </div>
          <div v-if="comments.items.length < (comments.total || 0)" class="comments-more">
            <van-button plain size="small" :loading="commentsLoading" @click="loadMoreComments">
              {{ $t('market.reviews_more') }}
            </van-button>
          </div>
        </template>
      </div>
    </template>

    <div :class="['footer-bar', { owned: isPurchased }]" v-if="indicator">
      <div class="price-line">
        <span class="price-label">{{ $t(isPurchased ? 'market.detail_purchased' : 'market.detail_price') }}</span>
        <span class="price-value">
          {{ priceText }}
        </span>
        <span v-if="isVipFree && !isPurchased" class="price-benefit">{{ $t('market.vip_free') }}</span>
      </div>
      <van-button
        v-if="!isPurchased"
        type="primary"
        round
        block
        :loading="purchasing"
        @click="handlePurchase"
      >{{ $t('market.detail_purchase') }}</van-button>
      <div v-else class="footer-actions">
        <van-button
          plain
          round
          block
          :loading="syncing"
          @click="syncCode"
        >{{ $t(isStrategyAsset && !strategyRoute ? 'market.restore_strategy' : 'market.sync_code') }}</van-button>
        <van-button
          v-if="isStrategyAsset"
          type="primary"
          round
          block
          :disabled="syncing || !strategyRoute"
          @click="goCreateStrategy"
        >{{ $t('market.use_script_template') }}</van-button>
        <van-button
          v-else
          type="primary"
          round
          block
          :disabled="!indicator.local_copy_id"
          @click="goIndicatorChart"
        >{{ $t('indicator_chart.view_chart') }}</van-button>
      </div>
    </div>

    <van-popup v-model:show="showAdaptation" position="bottom" round class="adaptation-popup" :close-on-click-overlay="!adapting">
      <div class="adaptation-sheet">
        <div class="adaptation-head">
          <strong>{{ $t('market.adaptation_title') }}</strong>
          <van-icon v-if="!adapting" name="cross" @click="showAdaptation = false" />
        </div>
        <p>{{ $t('market.adaptation_hint') }}</p>
        <van-field
          v-model.trim="adaptationTarget"
          :disabled="checkingCompatibility || adapting"
          :label="$t('market.adaptation_target')"
          placeholder="USStock:MSFT / Crypto:BTC/USDT"
          clearable
          @update:model-value="adaptationResult = null"
        />
        <div v-if="adaptationResult" :class="['compatibility-result', adaptationResult.compatible ? 'ok' : 'bad']">
          <van-icon :name="adaptationResult.compatible ? 'passed' : 'warning-o'" />
          <span>{{ $t(adaptationResult.compatible ? 'market.adaptation_compatible' : 'market.adaptation_incompatible') }}</span>
        </div>
        <div class="adaptation-actions">
          <van-button block round plain :disabled="!adaptationTarget || adapting" :loading="checkingCompatibility" @click="checkCompatibility">{{ $t('market.adaptation_check') }}</van-button>
          <van-button block round type="primary" :disabled="checkingCompatibility || !adaptationResult?.compatible" :loading="adapting" @click="createAdaptedCopy">{{ $t('market.adaptation_create') }}</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script>
import { parseFlag } from '@/utils/flags'
import indicatorPreview from '@/utils/indicatorPreview'
import { showConfirmDialog, showToast } from 'vant'
import { marketApi } from '@/api'
import {
  buildCreateRouteFromMarketAsset,
  getAssetLabel,
  getAssetType,
  isStrategyAsset
} from '@/utils/marketRoutes'

export default {
  directives: { indicatorPreview },
  name: 'MarketDetail',
  data() {
    return {
      loading: false,
      purchasing: false,
      syncing: false,
      indicator: null,
      comments: { items: [], total: 0, page: 1, page_size: 10 },
      commentsLoading: false,
      myComment: null,
      reviewRating: 5,
      reviewContent: '',
      reviewLoading: false,
      reviewSubmitting: false,
      performance: null,
      previewFailed: false,
      showAdaptation: false,
      adaptationTarget: '',
      adaptationResult: null,
      checkingCompatibility: false,
      adapting: false
    }
  },
  computed: {
    indicatorId() {
      return Number(this.$route.params.id)
    },
    isPurchased() {
      return !!(this.indicator?.is_purchased || this.indicator?.owned)
    },
    canReview() {
      return this.isPurchased && !this.indicator?.is_own
    },
    isVipFree() {
      return parseFlag(this.indicator?.vip_free)
    },
    priceText() {
      const base = this.indicator?.pricing_type === 'paid'
        ? this.$t('market.price_credits', { price: this.indicator.price })
        : this.$t('market.price_free')
      return base
    },
    assetType() {
      return getAssetType(this.indicator || {})
    },
    assetLabel() {
      return getAssetLabel(this.assetType, this.$t)
    },
    isStrategyAsset() {
      return isStrategyAsset(this.indicator || {})
    },
    authorName() {
      const author = this.indicator?.author || {}
      return author.nickname || author.username || this.indicator?.author_name || '-'
    },
    strategyContract() {
      const contract = this.indicator?.marketplace_contract || this.indicator?.strategy_contract ||
        this.performance?.marketplace_contract || this.performance?.strategy_contract
      return contract && typeof contract === 'object' ? contract : null
    },
    strategyRoute() {
      return buildCreateRouteFromMarketAsset(this.indicator || {})
    },
    bindingMode() {
      return String(this.strategyContract?.binding_mode || this.indicator?.binding_mode || 'unknown')
    },
    bindingModeLabel() {
      const key = `market.filter_binding_${this.bindingMode}`
      return this.$te(key) ? this.$t(key) : this.bindingMode
    },
    strategySignals() {
      if (!this.strategyContract) return []
      return [...new Set([
        ...(this.strategyContract.factor_dependencies || []),
        ...(this.strategyContract.fundamental_dependencies || [])
      ].filter(Boolean))]
    },
    strategyParameters() {
      return Array.isArray(this.strategyContract?.parameters) ? this.strategyContract.parameters : []
    },
    hasStrategyContractMetadata() {
      return this.strategySignals.length > 0 || (this.strategyContract?.data_fields || []).length > 0
    },
    strategyContractItems() {
      const contract = this.strategyContract || {}
      const instruments = Array.isArray(contract.instruments) ? contract.instruments : []
      const boundInstruments = Array.isArray(contract.bound_instruments) ? contract.bound_instruments : []
      const instrumentNames = boundInstruments.concat(instruments.map((item) => item.symbol || item.instrument_id)).filter(Boolean)
      const marketTypes = [...new Set([
        contract.market_type,
        ...instruments.map((item) => item.market_type || item.market)
      ].filter(Boolean))]
      const executionFrequency = contract.execution_frequency || contract.primary_frequency || ''
      const confirmationFrequencies = Array.isArray(contract.confirmation_frequencies)
        ? contract.confirmation_frequencies.filter(Boolean)
        : []
      const cadence = [this.executionModeLabel(contract.execution_mode), executionFrequency].filter((value) => value && value !== '-').join(' · ')
      const items = []
      const instrumentValue = instrumentNames.join(' · ') || contract.universe_reference
      if (instrumentValue) items.push({ key: 'instruments', label: this.$t('market.contract_instruments'), value: instrumentValue })
      if (marketTypes.length) items.push({ key: 'market', label: this.$t('market.contract_market_type'), value: marketTypes.map((value) => this.formatMarketType(value)).join(' · ') })
      if (cadence) items.push({ key: 'execution', label: this.$t('market.execution_frequency'), value: cadence })
      if (confirmationFrequencies.length) items.push({ key: 'confirmation_frequencies', label: this.$t('market.confirmation_frequencies'), value: confirmationFrequencies.join(' · ') })
      return items
    },
    headlineMetrics() {
      const source = this.performance || this.indicator || {}
      return [
        {
          key: 'return',
          label: this.$t('market.total_return_short'),
          value: this.formatPercent(source.total_return, true),
          tone: this.valueTone(source.total_return)
        },
        {
          key: 'win',
          label: this.$t('market.perf_win_rate'),
          value: this.formatPercent(source.win_rate_backtest || source.win_rate),
          tone: this.asNumber(source.win_rate_backtest || source.win_rate) >= 50 ? 'up' : ''
        },
        {
          key: 'drawdown',
          label: this.$t('market.max_drawdown_short'),
          value: this.formatDrawdown(source.max_drawdown),
          tone: 'risk'
        }
      ]
    },
    performanceMetrics() {
      const p = this.performance || {}
      return [
        { key: 'score', label: this.$t('market.score_short'), value: this.formatScore(p.score), tone: '' },
        { key: 'total', label: this.$t('market.total_return_short'), value: this.formatPercent(p.total_return, true), tone: this.valueTone(p.total_return) },
        { key: 'annual', label: this.$t('market.annual_return_short'), value: this.formatPercent(p.annual_return, true), tone: this.valueTone(p.annual_return) },
        { key: 'drawdown', label: this.$t('market.max_drawdown_short'), value: this.formatDrawdown(p.max_drawdown), tone: 'risk' },
        { key: 'sharpe', label: this.$t('market.sharpe_short'), value: this.formatRatio(p.sharpe), tone: '' },
        { key: 'profit', label: this.$t('market.profit_factor_short'), value: this.formatRatio(p.profit_factor), tone: '' },
        { key: 'strategy', label: this.$t('market.perf_strategy_count'), value: String(p.strategy_count || 0), tone: '' },
        { key: 'trade', label: this.$t('market.perf_trade_count'), value: String(p.trade_count || 0), tone: '' }
      ]
    },
    applicableTags() {
      const p = this.performance || this.indicator || {}
      const symbols = Array.isArray(p.applicable_symbols) ? p.applicable_symbols : []
      const timeframes = Array.isArray(p.applicable_timeframes) ? p.applicable_timeframes : []
      return symbols.concat(timeframes).filter(Boolean).slice(0, 8)
    },
    bestRunText() {
      const meta = this.performance?.best_run_meta
      if (!meta) return ''
      const scope = [meta.symbol, meta.timeframe].filter(Boolean).join(' · ')
      const ret = this.formatPercent(meta.total_return, true)
      const dd = this.formatDrawdown(meta.max_drawdown)
      return [scope, `${this.$t('market.total_return_short')} ${ret}`, `${this.$t('market.max_drawdown_short')} ${dd}`]
        .filter(Boolean)
        .join(' / ')
    },
    curvePoints() {
      const curve = Array.isArray(this.performance?.equity_curve) ? this.performance.equity_curve : []
      const values = curve.map((p) => this.asNumber(p.value)).filter((v) => Number.isFinite(v))
      if (values.length < 2) return ''
      const min = Math.min(...values)
      const max = Math.max(...values)
      const span = max - min || 1
      return values.map((value, index) => {
        const x = (index / (values.length - 1)) * 320
        const y = 88 - ((value - min) / span) * 76
        return `${x.toFixed(1)},${y.toFixed(1)}`
      }).join(' ')
    },
    curveAreaPath() {
      if (!this.curvePoints) return ''
      const points = this.curvePoints.split(' ')
      return `M ${points[0]} L ${points.slice(1).join(' L ')} L 320,96 L 0,96 Z`
    }
  },
  mounted() {
    this.load()
  },
  methods: {
    async load() {
      this.loading = true
      try {
        const detail = await marketApi.getIndicator(this.indicatorId)
        this.indicator = detail?.data || null
        this.performance = null
        if (this.isStrategyAsset) {
          try {
            const perf = await marketApi.getIndicatorPerformance(this.indicatorId)
            this.performance = perf?.data || null
          } catch {
            this.performance = null
          }
        }
      } catch {
        this.indicator = null
      } finally {
        this.loading = false
      }
      if (this.indicator) {
        await Promise.all([
          this.loadComments(1),
          this.canReview ? this.loadMyComment() : Promise.resolve()
        ])
      }
    },
    async loadComments(page = 1) {
      this.commentsLoading = true
      try {
        const res = await marketApi.getComments(this.indicatorId, {
          page,
          page_size: this.comments.page_size
        })
        const items = Array.isArray(res?.data?.items) ? res.data.items : []
        const total = Number(res?.data?.total || 0)
        if (page === 1) {
          this.comments = { ...this.comments, items, total, page }
        } else {
          this.comments = {
            ...this.comments,
            items: [...this.comments.items, ...items],
            total,
            page
          }
        }
      } catch {
        if (page === 1) this.comments = { ...this.comments, items: [], total: 0, page: 1 }
      } finally {
        this.commentsLoading = false
      }
    },
    loadMoreComments() {
      if (this.commentsLoading) return
      if (this.comments.items.length >= (this.comments.total || 0)) return
      this.loadComments((this.comments.page || 1) + 1)
    },
    async loadMyComment() {
      if (!this.canReview || this.reviewLoading) return
      this.reviewLoading = true
      try {
        const res = await marketApi.getMyComment(this.indicatorId)
        this.myComment = res?.data || null
        this.reviewRating = Number(this.myComment?.rating || 5)
        this.reviewContent = this.myComment?.content || ''
      } catch {
        this.myComment = null
        this.reviewRating = 5
        this.reviewContent = ''
      } finally {
        this.reviewLoading = false
      }
    },
    async submitReview() {
      if (!this.canReview || this.reviewSubmitting) return
      const rating = Math.min(5, Math.max(1, Number(this.reviewRating || 5)))
      const payload = { rating, content: String(this.reviewContent || '').trim() }
      this.reviewSubmitting = true
      try {
        if (this.myComment?.id) {
          await marketApi.updateComment(this.indicatorId, this.myComment.id, payload)
        } else {
          await marketApi.addComment(this.indicatorId, payload)
        }
        showToast({
          message: this.$t(this.myComment ? 'market.review_updated' : 'market.review_success'),
          type: 'success'
        })
        await Promise.all([this.loadMyComment(), this.loadComments(1)])
        const detail = await marketApi.getIndicator(this.indicatorId)
        if (detail?.data) this.indicator = detail.data
      } catch (err) {
        showToast({
          message: err?.response?.data?.msg || this.$t('market.review_failed'),
          type: 'fail'
        })
      } finally {
        this.reviewSubmitting = false
      }
    },
    formatDate(val) {
      if (!val) return ''
      const d = new Date(val)
      if (Number.isNaN(d.getTime())) return ''
      return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
    },
    asNumber(value) {
      const num = Number(value)
      return Number.isFinite(num) ? num : 0
    },
    formatScore(value) {
      return this.asNumber(value).toFixed(0)
    },
    formatPercent(value, signed = false) {
      const num = this.asNumber(value)
      const sign = signed && num > 0 ? '+' : ''
      return `${sign}${num.toFixed(Math.abs(num) >= 100 ? 0 : 1)}%`
    },
    formatDrawdown(value) {
      const num = this.asNumber(value)
      if (num === 0) return '0.0%'
      return `${num > 0 ? '-' : ''}${Math.abs(num).toFixed(1)}%`
    },
    formatRatio(value) {
      const num = this.asNumber(value)
      return num ? num.toFixed(2) : '-'
    },
    formatMarketType(value) {
      const type = String(value || '').toLowerCase()
      if (type === 'spot') return this.$t('trading.market_spot')
      if (type === 'swap') return this.$t('trading.market_futures')
      return value || '-'
    },
    executionModeLabel(mode) {
      const key = `market.execution_mode_${String(mode || 'bar').toLowerCase()}`
      return this.$te(key) ? this.$t(key) : String(mode || 'bar')
    },
    parameterLabel(parameter) {
      if (parameter?.label_key && this.$te(parameter.label_key)) return this.$t(parameter.label_key)
      return parameter?.label || parameter?.name || '-'
    },
    formatContractValue(value, type) {
      if (value === null || value === undefined || value === '') return '-'
      if (type === 'boolean') return value ? this.$t('common.yes') : this.$t('common.no')
      return String(value)
    },
    formatParameterRange(parameter) {
      const hasMin = parameter?.min !== null && parameter?.min !== undefined
      const hasMax = parameter?.max !== null && parameter?.max !== undefined
      if (!hasMin && !hasMax) return this.$t('market.parameter_no_range')
      return `${hasMin ? this.formatContractValue(parameter.min, parameter.type) : '-'} – ${hasMax ? this.formatContractValue(parameter.max, parameter.type) : '-'}`
    },
    valueTone(value) {
      const num = this.asNumber(value)
      if (num > 0) return 'up'
      if (num < 0) return 'down'
      return ''
    },
    async handlePurchase() {
      if (!this.indicator) return
      try {
        await showConfirmDialog({
          title: this.$t('market.purchase_confirm_title'),
          message: this.$t('market.purchase_confirm_desc', { price: this.indicator.price })
        })
      } catch {
        return
      }
      this.purchasing = true
      try {
        await marketApi.purchase(this.indicatorId)
        showToast({ message: this.$t('market.purchase_success'), type: 'success' })
        await this.load()
      } catch (err) {
        const msg = err?.response?.data?.msg || err?.message
        if (String(msg).toLowerCase().includes('credit')) {
          showToast({ message: this.$t('market.insufficient_credits'), type: 'fail' })
        }
      } finally {
        this.purchasing = false
      }
    },
    async syncCode() {
      if (!this.indicatorId || this.syncing) return
      const restoring = this.isStrategyAsset && !this.strategyRoute
      try {
        await showConfirmDialog({
          title: this.$t(restoring ? 'market.restore_strategy' : 'market.sync_code_confirm_title'),
          message: this.$t(restoring ? 'market.restore_strategy_hint' : 'market.sync_code_confirm_desc')
        })
      } catch {
        return
      }
      this.syncing = true
      try {
        const res = await marketApi.syncIndicator(this.indicatorId)
        showToast({ message: this.syncMessage(res?.msg), type: 'success' })
        await this.load()
      } catch {
        showToast({ message: this.$t('market.sync_fail'), type: 'fail' })
      } finally {
        this.syncing = false
      }
    },
    syncMessage(code) {
      const map = {
        success: 'market.sync_success',
        restored: 'market.sync_restored',
        already_latest: 'market.sync_already_latest'
      }
      return this.$t(map[code] || 'market.sync_success')
    },
    goCreateStrategy() {
      if (this.strategyRoute && !this.syncing) this.$router.push(this.strategyRoute)
    },
    openAdaptation() {
      this.adaptationTarget = ''
      this.adaptationResult = null
      this.showAdaptation = true
    },
    async checkCompatibility() {
      if (!this.adaptationTarget || this.checkingCompatibility || this.adapting) return
      this.adaptationResult = null
      this.checkingCompatibility = true
      try {
        const res = await marketApi.checkStrategyCompatibility(this.indicatorId, {
          target_instrument: this.adaptationTarget
        })
        this.adaptationResult = res?.data || null
      } catch {
        this.adaptationResult = { compatible: false }
      } finally {
        this.checkingCompatibility = false
      }
    },
    async createAdaptedCopy() {
      if (this.adapting || this.checkingCompatibility || !this.adaptationResult?.compatible || !this.adaptationTarget) return
      this.adapting = true
      try {
        const res = await marketApi.adaptStrategy(this.indicatorId, {
          target_instrument: this.adaptationTarget
        })
        const route = buildCreateRouteFromMarketAsset({
          asset_type: 'script_template',
          script_source_id: res?.data?.script_source_id,
          name: [this.indicator?.name, res?.data?.target_instrument || this.adaptationTarget].filter(Boolean).join(' · ')
        })
        if (!route) {
          showToast({ message: this.$t('market.adaptation_failed'), type: 'fail' })
          return
        }
        showToast({ message: this.$t('market.adaptation_created'), type: 'success' })
        this.showAdaptation = false
        this.$router.push(route)
      } catch (err) {
        showToast({ message: this.$t(err?.response?.data?.msg === 'strategy_incompatible' ? 'market.adaptation_incompatible' : 'market.adaptation_failed'), type: 'fail' })
      } finally {
        this.adapting = false
      }
    },
    goIndicatorChart() {
      const localIndicatorId = Number(this.indicator?.local_copy_id || 0)
      if (!localIndicatorId) {
        showToast({ message: this.$t('indicator_chart.local_copy_required'), type: 'fail' })
        return
      }
      this.$router.push({
        name: 'IndicatorChart',
        query: { indicator_id: localIndicatorId }
      })
    }
  }
}
</script>

<style scoped src="./market-detail.css"></style>
