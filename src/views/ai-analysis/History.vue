<template>
  <div class="history-page">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="$t('ai_analysis.history_title')" left-arrow @click-left="$router.back()" />

    <van-list
      v-if="list.length"
      v-model:loading="loading"
      :finished="finished"
      finished-text=""
      @load="loadMore"
    >
      <div v-for="item in list" :key="item.id" class="history-item" @click="openItem(item)">
        <div class="row top-row">
          <div class="title-line">
            <van-tag
              v-if="item.market"
              :color="getMarketColor(item.market)"
              text-color="#fff"
              size="medium"
              round
              class="market-tag"
            >{{ getMarketName(item.market) }}</van-tag>
            <span class="symbol">{{ item.symbol || '-' }}</span>
            <van-tag v-if="item.visibility.action" :type="decisionTone(item)" plain class="decision-tag">{{ decisionText(item) }}</van-tag>
            <van-tag
              :color="getStatusColor(item.status || 'completed')"
              plain
              class="status-tag"
            >{{ getStatusText(item.status || 'completed') }}</van-tag>
          </div>
        </div>

        <div v-if="item.currentReport && (item.displayConfidence != null || item.price != null)" class="meta">
          <span v-if="item.displayConfidence != null" class="confidence">{{ $t('ai_analysis.confidence') }}: {{ item.displayConfidence }}%</span>
          <span v-if="item.price != null" class="price">{{ formatNumber(item.price, item.market, item.symbol) }} {{ item.currency }}</span>
        </div>

        <div v-if="item.summary" class="summary" v-bind="item.prose"><ReportText :text="truncatedSummary(item.summary)" /></div>

        <div class="meta meta-bottom">
          <span>{{ item.timeframe || '-' }}</span>
          <span>{{ formatTime(item.created_at) }}</span>
        </div>

        <div class="actions" @click.stop>
          <van-button
            size="mini"
            plain
            type="primary"
            :disabled="(item.status || '').toLowerCase() === 'processing'"
            @click="openItem(item)"
          >{{ $t(item.currentReport ? 'ai_analysis.view_result' : 'professional_report.regenerate') }}</van-button>
          <span class="action-link" @click="removeItem(item)">{{ $t('ai_analysis.delete_record') }}</span>
        </div>
      </div>
    </van-list>
    <van-empty v-else-if="!loading" :description="$t('ai_analysis.history_empty')" />
  </div>
</template>

<script>
import { showConfirmDialog, showToast } from 'vant'
import { aiAnalysisApi } from '@/api'
import { useAiAnalysisStore } from '@/stores'
import ReportText from '@/components/ReportText.vue'
import { buildHistoryResultPayload } from '@/utils/aiAnalysisHistory'
import { reportActionVisibility, reportCurrentPrice, reportProseAttrs } from '@/utils/professionalReport'
import { formatFuturesPrice } from '@/utils/futuresPricePrecision'

const MARKET_COLORS = {
  Crypto: '#722ed1',
  USStock: '#1890ff',
  Forex: '#13c2c2',
  ChinaStock: '#fa541c',
  CNStock: '#fa541c',
  HKStock: '#eb2f96',
  Futures: '#fa8c16',
  Commodities: '#faad14'
}

const STATUS_COLORS = {
  pending: 'var(--text-2)',
  processing: 'var(--accent-ink)',
  completed: 'var(--up)',
  failed: 'var(--down)'
}

export default {
  name: 'AiAnalysisHistory',
  components: { ReportText },
  data() {
    return {
      loading: false,
      finished: false,
      page: 1
    }
  },
  computed: {
    aiStore() { return useAiAnalysisStore() },
    list() {
      return this.aiStore.history.map(item => {
        const report = buildHistoryResultPayload(item)?.report
        const visibility = reportActionVisibility(report)
        const profile = report?.decision_profile
        const price = reportCurrentPrice(report) ?? (report?.research_note ? null : item.price)
        return {
          ...item, currentReport: Boolean(report), visibility,
          summary: report?.research_note?.headline || item.summary,
          prose: reportProseAttrs(report?.language),
          decision: profile?.decision || item.decision,
          displayConfidence: visibility.confidence ? this.formatConfidence(item.confidence, profile?.confidence) : null,
          price: price != null && price !== '' && Number.isFinite(Number(price)) ? price : null,
          currency: report?.instrument?.quote_currency || item.currency || ''
        }
      })
    }
  },
  mounted() {
    this.page = 1
    this.finished = false
    this.loadMore()
  },
  methods: {
    async loadMore() {
      if (this.loading) return
      this.loading = true
      try {
        const res = await aiAnalysisApi.getAllHistory({ page: this.page, pagesize: 20 })
        const existing = this.page === 1 ? [] : this.aiStore.history
        const merged = existing.concat(res.data?.list || [])
        this.aiStore.setHistory({ list: merged, total: res.data?.total || merged.length })
        if (merged.length >= (res.data?.total || merged.length) || (res.data?.list || []).length === 0) {
          this.finished = true
        } else {
          this.page += 1
        }
      } catch (err) {
        this.finished = true
      } finally {
        this.loading = false
      }
    },
    async removeItem(item) {
      try {
        await showConfirmDialog({
          title: this.$t('ai_analysis.delete_record'),
          message: this.$t('ai_analysis.delete_confirm')
        })
        await aiAnalysisApi.deleteHistory(item.id)
        const filtered = this.aiStore.history.filter((r) => r.id !== item.id)
        this.aiStore.setHistory({ list: filtered, total: filtered.length })
        showToast({ message: this.$t('common.success'), type: 'success' })
      } catch (err) {
        // cancelled
      }
    },
    /** Open only persisted professional_report_v1 artifacts. */
    openItem(item) {
      if ((item.status || '').toLowerCase() === 'processing') {
        showToast({ message: this.$t('ai_analysis.history_processing'), type: 'fail' })
        return
      }

      const payload = buildHistoryResultPayload(item)
      if (!payload) {
        this.aiStore.setLastResult(null)
        this.$router.push({path:'/ai-analysis',query:{market:item.market,symbol:item.symbol}})
        showToast({ message: this.$t('professional_report.contract_required_desc') })
        return
      }
      this.aiStore.setLastResult(payload)
      this.$router.push('/ai-analysis')
    },
    decisionText(item) {
      if (!item.currentReport) return this.$t('professional_report.contract_required')
      const d = String(item.decision || '').toUpperCase()
      if (d.includes('BUY')) return this.$t('ai_analysis.decision_buy')
      if (d.includes('SELL')) return this.$t('ai_analysis.decision_sell')
      return this.$t('ai_analysis.decision_hold')
    },
    decisionTone(item) {
      if (!item.currentReport) return 'warning'
      const d = String(item.decision || '').toUpperCase()
      if (d.includes('BUY')) return 'success'
      if (d.includes('SELL')) return 'danger'
      return 'warning'
    },
    getMarketColor(market) {
      return MARKET_COLORS[market] || '#8c8c8c'
    },
    getMarketName(market) {
      const raw = String(market || '').toLowerCase()
      const key = `ai_analysis.market_${raw === 'cnstock' ? 'chinastock' : raw}`
      const text = this.$t(key)
      return text === key ? (market || '-') : text
    },
    getStatusColor(status) {
      return STATUS_COLORS[status] || 'var(--text-2)'
    },
    getStatusText(status) {
      const key = `ai_analysis.status_${String(status || '').toLowerCase()}`
      const text = this.$t(key)
      return text === key ? status : text
    },
    formatConfidence(value, reportPercent) {
      const raw = reportPercent ?? value
      if (raw == null || raw === '' || !Number.isFinite(Number(raw))) return null
      const num = Number(raw)
      return Math.round(reportPercent == null && num <= 1 ? num * 100 : num)
    },
    formatNumber(value, market, symbol) {
      const num = Number(value || 0)
      if (!Number.isFinite(num) || num === 0) return '0'
      const futuresPrice = formatFuturesPrice(value, market, symbol, this.$i18n.locale)
      if (futuresPrice !== null) return futuresPrice
      if (num >= 1000) return num.toLocaleString(this.$i18n.locale, { maximumFractionDigits: 2 })
      return num.toFixed(num < 1 ? 6 : 4)
    },
    truncatedSummary(text) {
      if (!text) return ''
      const s = String(text)
      return s.length > 100 ? `${s.slice(0, 100)}...` : s
    },
    formatTime(value) {
      if (!value) return ''
      const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    }
  }
}
</script>

<style scoped>
.history-page {
  min-height: 100vh;
  padding-bottom: 60px;
}
:deep(.van-nav-bar) { background: transparent; }
:deep(.van-nav-bar .van-nav-bar__title),
:deep(.van-nav-bar .van-icon) { color: var(--text); }

.history-item {
  margin: 12px var(--page-gutter);
  padding: 14px 16px;
  border-radius: var(--radius);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
}
.row { display: flex; justify-content: space-between; align-items: center; }
.top-row { margin-bottom: 8px; }
.title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.market-tag {
  font-size: 11px;
  font-weight: 700;
}
.symbol { overflow-wrap: anywhere; min-width: 0; color: var(--text); font-weight: 700; font-size: 15px; }
.decision-tag, .status-tag {
  font-size: 11px;
  line-height: 18px;
  background: transparent;
  --van-tag-success-color: var(--up);
  --van-tag-danger-color: var(--down);
  --van-tag-warning-color: var(--text-2);
}
.meta {
  margin-top: 6px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
  gap: 10px;
}
.meta .confidence { font-weight: 600; color: var(--text-2); }
.meta .price { font-weight: 700; color: var(--c-amber); font-variant-numeric: tabular-nums; }
.summary { margin-top: 10px; font-size: 12px; color: var(--text-2); line-height: 1.6; overflow-wrap: anywhere; }
.meta-bottom { margin-top: 8px; font-size: 11px; }
.actions {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.actions :deep(.van-button) {
  height: 28px;
  border-radius: 8px;
  font-size: 12px;
}
.action-link { color: var(--down); font-size: 12px; }
</style>
