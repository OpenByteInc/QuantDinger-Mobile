<template>
  <div :class="['market-page', isStrategyAsset ? 'strategy-market' : 'indicator-market']">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="$t('market.title')" left-arrow @click-left="$router.back()">
      <template #right>
        <button type="button" class="purchases-link" @click="$router.push('/market/my-purchases')">
          <van-icon name="bag-o" />
          <span>{{ $t('market.purchased_short') }}</span>
        </button>
      </template>
    </van-nav-bar>

    <main>
      <section class="market-controls" :aria-label="$t('market.asset_type_label')">
        <div class="asset-tabs" role="tablist" :aria-label="$t('market.asset_type_label')">
          <button
            v-for="opt in assetOptions"
            :key="opt.value"
            type="button"
            role="tab"
            :aria-selected="assetType === opt.value"
            :disabled="loading"
            :class="['asset-tab', { active: assetType === opt.value }]"
            @click="setAssetType(opt.value)"
          >
            <van-icon :name="opt.icon" />
            <span>{{ opt.label }}</span>
            <strong>{{ opt.count }}</strong>
          </button>
        </div>

        <van-search
          v-model="keyword"
          shape="round"
          :placeholder="$t(isStrategyAsset ? 'market.search_script_placeholder' : 'market.search_indicator_placeholder')"
          @search="reload"
          @clear="reload"
        />

        <div v-if="isStrategyAsset" class="filter-rail" role="group" :aria-label="$t('market.strategy_filters')">
          <button
            v-for="control in strategyToolbarFilters"
            :key="control.key"
            type="button"
            :class="['filter-chip', { active: control.active }]"
            @click="openStrategyFilters(control.key)"
          >
            <span>{{ control.label }}</span>
            <van-icon name="arrow-down" />
          </button>
          <button type="button" :class="['filter-chip', { active: !!pricing }]" @click="showPricingPicker = true">
            <span>{{ pricingLabel }}</span>
            <van-icon name="arrow-down" />
          </button>
          <button
            type="button"
            :class="['filter-chip', 'filter-more', { active: activeStrategyFilterCount > 0 }]"
            :aria-label="$t('market.strategy_filters')"
            @click="openStrategyFilters()"
          >
            <van-icon name="filter-o" />
            <span>{{ $t('market_design.filters') }}</span>
            <b v-if="activeStrategyFilterCount">{{ activeStrategyFilterCount }}</b>
          </button>
        </div>

        <div v-else class="filter-rail indicator-filter-rail" role="group" :aria-label="$t('market.indicator_filters')">
          <button type="button" :class="['filter-chip', { active: !!codeVisibility }]" @click="showCodePicker = true">
            <span>{{ codeVisibilityLabel }}</span>
            <van-icon name="arrow-down" />
          </button>
          <button type="button" :class="['filter-chip', { active: !!pricing }]" @click="showPricingPicker = true">
            <span>{{ pricingLabel }}</span>
            <van-icon name="arrow-down" />
          </button>
        </div>
      </section>

      <div class="market-feed">
        <header class="section-heading">
          <strong>{{ $t(isStrategyAsset ? 'market.strategy_results' : 'market.indicator_results', { count: total }) }}</strong>
          <button type="button" :aria-label="$t('market.sort_label') + ': ' + sortLabel" @click="showSortPicker = true"><van-icon name="sort" /> {{ sortLabel }} <van-icon name="arrow-down" /></button>
        </header>
        <section v-if="isStrategyAsset && items.length" class="strategy-results">
          <div class="strategy-list">
            <article
              v-for="item in items"
              :key="item.id"
              class="strategy-row"
              role="link"
              tabindex="0"
              @click="openDetail(item)"
              @keyup.enter="openDetail(item)"
            >
              <div class="strategy-score" :class="scoreClass(item)">
                <strong>{{ hasBacktest(item) ? formatScore(item.score) : '—' }}</strong>
                <span>{{ $t('market.score_short') }}</span>
              </div>
              <div class="strategy-main">
                <div class="strategy-title-line">
                  <AssetLogo v-if="item.symbol && item.market" :asset="item" />
                  <h2>{{ item.name }}</h2>
                </div>
                <div class="strategy-meta">
                  <span v-for="tag in strategyMeta(item)" :key="tag">{{ tag }}</span>
                  <span v-if="hasBacktest(item)">{{ $t('market.sample_count', { count: asNumber(item.sample_size) }) }}</span>
                </div>
                <p v-if="item.description" class="strategy-desc">{{ shortDesc(item.description, 68) }}</p>
              </div>
              <div class="strategy-price">
                <div class="price-copy">
                  <span :class="isPaidItem(item) ? 'paid' : 'free'">{{ priceText(item) }}</span>
                  <em v-if="item.vip_free">{{ $t('market.vip_free') }}</em>
                </div>
                <span v-if="hasBacktest(item)" class="tested-badge"><van-icon name="passed" /> {{ $t('market.backtested') }}</span>
                <van-icon name="arrow" />
              </div>
              <div class="strategy-metrics">
                <div v-for="metric in strategyMetrics(item)" :key="metric.key">
                  <span>{{ metric.label }}</span>
                  <strong :class="metric.tone">{{ metric.value }}</strong>
                </div>
              </div>
            </article>
          </div>
        </section>

        <template v-else-if="items.length">
          <section class="indicator-results">
            <div class="indicator-list">
              <article
                v-for="item in indicatorCatalogItems"
                :key="item.id"
                class="indicator-row"
                role="link"
                tabindex="0"
                @click="openDetail(item)"
                @keyup.enter="openDetail(item)"
              >
                <div :class="['indicator-thumb', { empty: !indicatorHasPreview(item) }]">
                  <img
                    v-if="indicatorHasPreview(item)"
                    v-indicator-preview="item.preview_image"
                    :alt="item.name"
                    @error="markImageError(item.id)"
                  />
                  <van-icon v-else name="bar-chart-o" />
                </div>
                <div class="indicator-row-main">
                  <div class="indicator-row-title">
                    <h2>{{ item.name }}</h2>
                  </div>
                  <p class="author-line">{{ authorName(item) }}</p>
                  <p class="indicator-description">{{ indicatorDescription(item) }}</p>
                </div>
                <div class="indicator-row-meta">
                  <span :class="['visibility-badge', visibilityTone(item)]">{{ visibilityLabel(item) }}</span>
                  <div v-if="indicatorScope(item, 2).length" class="indicator-tags compact">
                    <span v-for="tag in indicatorScope(item, 2)" :key="tag">{{ tag }}</span>
                  </div>
                  <div class="indicator-row-stats">
                    <span :class="{ 'rated': asNumber(item.avg_rating) > 0 }"><van-icon name="star" /> {{ formatRating(item.avg_rating) }}</span>
                    <span><van-icon name="friends-o" /> {{ compactNumber(item.purchase_count) }}</span>
                  </div>
                </div>
                <div class="indicator-row-price">
                  <strong :class="isPaidItem(item) ? 'paid' : 'free'">{{ priceText(item) }}</strong>
                  <em v-if="item.vip_free">{{ $t('market.vip_free') }}</em>
                  <van-icon name="arrow" />
                </div>
              </article>
            </div>
          </section>
        </template>
      </div>

      <AppPagination v-if="!loading && items.length && pageCount > 1" class="market-pagination" :model-value="page" :page-count="pageCount" :label="$t('market.pagination')" mode="simple" :disabled="loading" @update:model-value="goPage" />

      <div v-if="loading" class="market-loading" role="status">
        <van-loading size="18" />
        <span>{{ $t('common.loading') }}</span>
      </div>

      <div v-if="!loading && !items.length" class="market-empty" role="status">
        <van-icon :name="loadFailed ? 'warning-o' : 'bag-o'" class="empty-icon" />
        <strong>{{ emptyStateTitle }}</strong>
        <p>{{ emptyStateDescription }}</p>
        <div class="empty-actions">
          <van-button round type="primary" size="small" @click="reload">{{ $t('common.refresh') }}</van-button>
          <van-button v-if="hasActiveFilters" round plain size="small" @click="clearFilters">{{ $t('market.clear_filters') }}</van-button>
          <van-button v-else round plain size="small" @click="$router.push('/trading')">{{ $t('market.view_my_strategies') }}</van-button>
        </div>
      </div>
    </main>

    <van-popup v-model:show="showSortPicker" position="bottom" round teleport="body">
      <van-picker :model-value="[sort]" :columns="sortColumns" @cancel="showSortPicker = false" @confirm="onSortSelect" />
    </van-popup>
    <van-popup v-model:show="showPricingPicker" position="bottom" round teleport="body">
      <van-picker :model-value="[pricing]" :columns="pricingColumns" @cancel="showPricingPicker = false" @confirm="onPricingSelect" />
    </van-popup>
    <van-popup v-model:show="showCodePicker" position="bottom" round teleport="body">
      <van-picker :model-value="[codeVisibility]" :columns="codeVisibilityColumns" @cancel="showCodePicker = false" @confirm="onCodeSelect" />
    </van-popup>
    <van-popup v-model:show="showStrategyFilters" position="bottom" round class="strategy-filter-popup" teleport="body">
      <div class="filter-sheet">
        <div class="filter-sheet-head">
          <strong>{{ $t('market.strategy_filters') }}</strong>
          <button type="button" @click="resetDraftStrategyFilters">{{ $t('market.reset_filters') }}</button>
        </div>
        <div v-for="group in strategyFilterGroups" :key="group.key" :class="['filter-group', { focused: focusedFilterGroup === group.key }]">
          <label>{{ group.label }}</label>
          <div class="filter-chips">
            <button
              v-for="option in group.options"
              :key="option.value || 'all'"
              type="button"
              :class="{ active: draftStrategyFilters[group.key] === option.value }"
              @click="draftStrategyFilters[group.key] = option.value"
            >{{ option.label }}</button>
          </div>
        </div>
        <div class="filter-sheet-actions">
          <van-button block round plain @click="showStrategyFilters = false">{{ $t('common.cancel') }}</van-button>
          <van-button block round type="primary" @click="applyStrategyFilters">{{ $t('market.apply_filters') }}</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script>
import AssetLogo from '@/components/AssetLogo.vue'
import indicatorPreview from '@/utils/indicatorPreview'
import AppPagination from '@/components/AppPagination.vue'
import { marketApi } from '@/api'
import { ASSET_TYPES, isStrategyAsset, normalizeAssetType } from '@/utils/marketRoutes'

export default {
  directives: { indicatorPreview },
  components: { AssetLogo, AppPagination },
  name: 'Market',
  data() {
    return {
      items: [], keyword: '', pricing: '', codeVisibility: '',
      assetType: ASSET_TYPES.SCRIPT_TEMPLATE,
      assetCounts: { indicator: 0, script_template: 0 },
      sort: 'recommended', page: 1, pageSize: 10, total: 0, totalPages: 0,
      loading: false, loadFailed: false,
      showSortPicker: false, showPricingPicker: false, showCodePicker: false,
      showStrategyFilters: false, focusedFilterGroup: '',
      strategyFilters: this.emptyStrategyFilters(),
      draftStrategyFilters: this.emptyStrategyFilters(),
      imageErrors: {}
    }
  },
  computed: {
    assetOptions() {
      return [
        { value: ASSET_TYPES.INDICATOR, label: this.$t('market.asset_indicator'), icon: 'bar-chart-o', count: this.assetCounts.indicator },
        { value: ASSET_TYPES.SCRIPT_TEMPLATE, label: this.$t('market.asset_script_template'), icon: 'description', count: this.assetCounts.script_template }
      ]
    },
    isStrategyAsset() { return this.assetType === ASSET_TYPES.SCRIPT_TEMPLATE },
    indicatorCatalogItems() { return this.isStrategyAsset ? [] : this.items },
    pageCount() { return Math.max(1, this.totalPages || Math.ceil(this.total / this.pageSize)) },
    sortColumns() {
      const common = [
        { value: 'recommended', text: this.$t('market.sort_recommended') },
        { value: 'newest', text: this.$t('market.sort_newest') },
        { value: 'hot', text: this.$t('market.sort_hot') },
        { value: 'rating', text: this.$t('market.sort_rating') },
        { value: 'price_asc', text: this.$t('market.sort_price_asc') },
        { value: 'price_desc', text: this.$t('market.sort_price_desc') }
      ]
      return this.isStrategyAsset ? [{ value: 'score', text: this.$t('market.sort_score') }, ...common] : common
    },
    sortLabel() {
      return this.sortColumns.find((entry) => entry.value === this.sort)?.text || this.$t('market.sort_recommended')
    },
    pricingColumns() {
      return [
        { value: '', text: this.$t('market.filter_all_prices') },
        { value: 'free', text: this.$t('market.filter_free') },
        { value: 'paid', text: this.$t('market.filter_paid') },
        { value: 'vip_free', text: this.$t('market.filter_vip_free') }
      ]
    },
    pricingLabel() {
      return this.pricing ? this.pricingColumns.find((entry) => entry.value === this.pricing)?.text : this.$t('market.filter_price')
    },
    codeVisibilityColumns() {
      return [
        { value: '', text: this.$t('market.filter_all_code') },
        { value: 'visible', text: this.$t('market.code_visible') },
        { value: 'hidden', text: this.$t('market.code_hidden') }
      ]
    },
    codeVisibilityLabel() {
      return this.codeVisibility ? this.codeVisibilityColumns.find((entry) => entry.value === this.codeVisibility)?.text : this.$t('market.filter_code')
    },
    activeStrategyFilterCount() { return Object.values(this.strategyFilters).filter(Boolean).length },
    strategyToolbarFilters() {
      return [
        { key: 'market', label: this.strategyFilterLabel('market', this.$t('market.filter_market')), active: !!this.strategyFilters.market }
      ]
    },
    strategyFilterGroups() {
      return [
        { key: 'market', label: this.$t('market.filter_market'), options: this.filterChoices('market', ['usstock', 'crypto', 'cnstock', 'hkstock']) },
        { key: 'market_type', label: this.$t('market.filter_market_type'), options: this.filterChoices('market_type', ['spot', 'swap']) },
        { key: 'binding_mode', label: this.$t('market.filter_binding'), options: this.filterChoices('binding', ['parameterized', 'fixed', 'portfolio', 'universe']) },
        { key: 'strategy_type', label: this.$t('market.filter_strategy_type'), options: this.filterChoices('strategy_type', ['cta', 'portfolio']) },
        { key: 'direction_mode', label: this.$t('market.filter_direction'), options: this.filterChoices('direction', ['long_only', 'short_only', 'both', 'neutral']) },
        { key: 'leverage', label: this.$t('market.filter_leverage'), options: this.filterChoices('leverage', ['no', 'yes']) }
      ]
    },
    hasActiveFilters() { return !!(this.keyword || this.pricing || this.codeVisibility || this.activeStrategyFilterCount) },
    emptyStateTitle() {
      if (this.loadFailed) return this.$t('market.empty_load_title')
      if (this.hasActiveFilters) return this.$t('market.empty_filter_title')
      return this.$t(this.isStrategyAsset ? 'market.empty_strategy_title' : 'market.empty_indicator_title')
    },
    emptyStateDescription() {
      if (this.loadFailed) return this.$t('market.empty_load_desc')
      if (this.hasActiveFilters) return this.$t('market.empty_filter_desc')
      return this.$t(this.isStrategyAsset ? 'market.empty_strategy_desc' : 'market.empty_indicator_desc')
    }
  },
  mounted() {
    if (this.$route.query?.asset_type) this.assetType = normalizeAssetType(this.$route.query.asset_type)
    this.sort = this.defaultSortFor(this.assetType)
    this.reload()
  },
  methods: {
    defaultSortFor() { return 'recommended' },
    async reload() {
      this.page = 1; this.totalPages = 0; this.items = []; this.imageErrors = {}; this.loadFailed = false
      await this.loadPage()
    },
    async loadPage() {
      if (this.loading) return
      this.loading = true
      try {
        const res = await marketApi.getIndicators({
          page: this.page, page_size: this.pageSize, keyword: this.keyword || undefined,
          pricing_type: this.pricing === 'vip_free' ? undefined : (this.pricing || undefined),
          vip_free: this.pricing === 'vip_free' ? 1 : undefined,
          code_visibility: !this.isStrategyAsset && this.codeVisibility ? this.codeVisibility : undefined,
          asset_type: this.assetType, sort_by: this.sort,
          ...(this.isStrategyAsset ? this.strategyFilters : {})
        })
        const data = res.data || {}
        const list = data.items || []
        this.items = list
        this.total = Number(data.total || this.items.length)
        this.totalPages = Number(data.total_pages || Math.ceil(this.total / this.pageSize))
        const counts = data.asset_type_counts || {}
        this.assetCounts = {
          indicator: Number.isFinite(Number(counts.indicator))
            ? Number(counts.indicator)
            : (this.assetType === ASSET_TYPES.INDICATOR ? this.total : this.assetCounts.indicator),
          script_template: Number.isFinite(Number(counts.script_template))
            ? Number(counts.script_template)
            : (this.assetType === ASSET_TYPES.SCRIPT_TEMPLATE ? this.total : this.assetCounts.script_template)
        }
      } catch (err) {
        this.loadFailed = true
      } finally { this.loading = false }
    },
    async goPage(nextPage) {
      const target = Math.min(this.pageCount, Math.max(1, Number(nextPage) || 1))
      if (target === this.page || this.loading) return
      this.page = target; this.items = []; this.imageErrors = {}; this.loadFailed = false
      await this.loadPage()
      this.$nextTick(() => {
        const scrollContainer = this.$el?.closest('.app-main') || window
        scrollContainer.scrollTo({ top: 0, behavior: 'auto' })
      })
    },
    setAssetType(value) {
      const next = normalizeAssetType(value)
      if (this.assetType === next) return
      this.assetType = next; this.sort = this.defaultSortFor(next); this.codeVisibility = ''
      if (next !== ASSET_TYPES.SCRIPT_TEMPLATE) {
        this.strategyFilters = this.emptyStrategyFilters(); this.draftStrategyFilters = this.emptyStrategyFilters()
      }
      this.$router.replace({ path: '/market/all', query: { ...this.$route.query, asset_type: next } })
      this.reload()
    },
    setSort(value) { if (this.sort !== value) { this.sort = value; this.reload() } },
    onSortSelect(payload) { const selected = this.selectedPickerOption(payload); if (selected) this.sort = selected.value; this.showSortPicker = false; this.reload() },
    onPricingSelect(payload) { const selected = this.selectedPickerOption(payload); if (selected) this.pricing = selected.value; this.showPricingPicker = false; this.reload() },
    onCodeSelect(payload) { const selected = this.selectedPickerOption(payload); if (selected) this.codeVisibility = selected.value; this.showCodePicker = false; this.reload() },
    selectedPickerOption(payload) { return payload?.selectedOptions?.[0] || payload?.[0] || null },
    clearFilters() {
      this.keyword = ''; this.pricing = ''; this.codeVisibility = ''
      this.strategyFilters = this.emptyStrategyFilters(); this.draftStrategyFilters = this.emptyStrategyFilters()
      this.sort = this.defaultSortFor(this.assetType); this.reload()
    },
    openDetail(item) { this.$router.push(`/market/indicator/${item.id}`) },
    openStrategyFilters(group = '') { this.focusedFilterGroup = group; this.draftStrategyFilters = { ...this.strategyFilters }; this.showStrategyFilters = true },
    resetDraftStrategyFilters() { this.draftStrategyFilters = this.emptyStrategyFilters() },
    applyStrategyFilters() { this.strategyFilters = { ...this.draftStrategyFilters }; this.showStrategyFilters = false; this.reload() },
    emptyStrategyFilters() { return { market: '', market_type: '', binding_mode: '', strategy_type: '', direction_mode: '', leverage: '' } },
    filterChoices(group, values) {
      return [{ value: '', label: this.$t('market.filter_all') }, ...values.map((value) => ({ value, label: this.$t(`market.filter_${group}_${value}`) }))]
    },
    strategyFilterLabel(key, fallback) {
      const value = this.strategyFilters[key]
      if (!value) return fallback
      const group = this.strategyFilterGroups.find((entry) => entry.key === key)
      return group?.options.find((entry) => entry.value === value)?.label || fallback
    },
    isStrategyItem(item) { return isStrategyAsset(item) },
    hasBacktest(item) { return this.isStrategyItem(item) && this.asNumber(item.sample_size) > 0 },
    asNumber(value) { const number = Number(value); return Number.isFinite(number) ? number : 0 },
    formatScore(value) { return Math.round(this.asNumber(value)) },
    formatPercent(value, signed = false) {
      const number = this.asNumber(value); const sign = signed && number > 0 ? '+' : ''
      return `${sign}${number.toFixed(Math.abs(number) >= 100 ? 0 : 1)}%`
    },
    formatDrawdown(value) { return `${Math.abs(this.asNumber(value)).toFixed(1)}%` },
    formatRatio(value) { const number = Number(value); return Number.isFinite(number) && number !== 0 ? number.toFixed(2) : '—' },
    formatRating(value) { const number = this.asNumber(value); return number > 0 ? number.toFixed(1) : '—' },
    valueTone(value) { const number = this.asNumber(value); if (number > 0) return 'up'; if (number < 0) return 'down'; return '' },
    scoreClass(item) {
      const score = this.asNumber(item.score)
      if (!this.hasBacktest(item)) return 'empty'
      if (score >= 80) return 'top'
      if (score >= 60) return 'good'
      return ''
    },
    strategyMetrics(item) {
      return [
        { key: 'total', label: this.$t('market.total_return_short'), value: this.formatPercent(item.total_return, true), tone: this.valueTone(item.total_return) },
        { key: 'annual', label: this.$t('market.annual_return_short'), value: this.formatPercent(item.annual_return, true), tone: this.valueTone(item.annual_return) },
        { key: 'drawdown', label: this.$t('market.max_drawdown_short'), value: this.formatDrawdown(item.max_drawdown), tone: 'risk' },
        { key: 'sharpe', label: this.$t('market.sharpe_short'), value: this.formatRatio(item.sharpe), tone: this.asNumber(item.sharpe) >= 1 ? 'up' : '' }
      ]
    },
    strategyMeta(item) {
      const contract = item.marketplace_contract || item.strategy_contract || {}
      const bound = Array.isArray(contract.bound_instruments) ? contract.bound_instruments : []
      const tested = Array.isArray(item.tested_instruments) ? item.tested_instruments : []
      const symbol = bound[0] || tested[0] || ''
      const marketType = contract.market_type || ''
      const frequency = contract.execution_frequency || contract.primary_frequency || item.execution_frequency || ''
      const direction = item.direction_mode ? this.directionLabel(item.direction_mode) : ''
      return [symbol, marketType ? String(marketType).toUpperCase() : '', frequency, direction].filter(Boolean).slice(0, 4)
    },
    directionLabel(value) { const key = `market.filter_direction_${value}`; return this.$te(key) ? this.$t(key) : value },
    indicatorScope(item, limit = 3) {
      const symbols = Array.isArray(item.applicable_symbols) ? item.applicable_symbols : []
      const timeframes = Array.isArray(item.applicable_timeframes) ? item.applicable_timeframes : []
      return symbols.concat(timeframes).filter(Boolean).slice(0, limit)
    },
    visibilityLabel(item) { return item.code_hidden || item.is_encrypted ? this.$t('market.code_hidden') : this.$t('market.code_visible') },
    visibilityTone(item) { return item.code_hidden || item.is_encrypted ? 'protected' : 'visible' },
    authorName(item) {
      const name = item.author?.nickname || item.author?.username || this.$t('market.community_author')
      return this.$t('market.by_author', { name })
    },
    indicatorHasPreview(item) { return !!(item?.preview_image && !this.imageErrors[item.id]) },
    indicatorDescription(item) {
      const description = String(item?.description || item?.summary || '').trim()
      return description || this.$t('market.description_empty')
    },
    priceText(item) {
      return this.isPaidItem(item) ? this.$t('market.price_credits', { price: item.price }) : this.$t('market.price_free')
    },
    isPaidItem(item) { return item?.pricing_type === 'paid' || this.asNumber(item?.price) > 0 },
    compactNumber(value) {
      const number = this.asNumber(value)
      if (number >= 10000) return `${(number / 10000).toFixed(number >= 100000 ? 0 : 1)}w`
      if (number >= 1000) return `${(number / 1000).toFixed(number >= 10000 ? 0 : 1)}k`
      return String(Math.round(number))
    },
    shortDesc(text, maxLength = 80) { if (!text) return ''; return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text },
    markImageError(id) { this.imageErrors = { ...this.imageErrors, [id]: true } }
  }
}
</script>

<style scoped src="./market-catalog.css"></style>
