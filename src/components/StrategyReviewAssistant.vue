<template>
  <section class="strategy-review" :aria-label="$t('reviewChat.title')" :style="viewportHeight ? { height: viewportHeight + 'px' } : undefined">
    <header class="review-heading">
      <button type="button" :aria-label="$t('common.back')" @click="$emit('back')"><van-icon name="arrow-left" /></button>
      <div><h1>{{ $t('reviewChat.title') }}</h1><p>{{ strategyName || loadedName || '#' + strategyId }}</p></div>
      <button type="button" :disabled="busy" :aria-label="$t('reviewChat.history')" @click="openHistory"><van-icon name="clock-o" /></button>
      <button type="button" :disabled="busy" :aria-label="$t('reviewChat.new')" @click="newConversation"><van-icon name="plus" /></button>
    </header>
    <div class="review-context">
      <TradeOptionPicker v-model="lookbackDays" :label="$t('reviewChat.scope')" :options="rangeOptions" :disabled="busy" />
      <span>{{ $t('reviewChat.readOnly') }}</span>
    </div>
    <div ref="thread" class="review-messages" :aria-busy="busy">
      <details class="review-disclosure"><summary>{{ $t('reviewChat.evidence') }}</summary><p>{{ $t('reviewChat.contextHelp') }}</p></details>
      <van-loading v-if="historyLoading" class="review-loading" vertical>{{ $t('common.loading') }}</van-loading>
      <div v-else-if="!messages.length && selectedTrade" class="review-welcome">
        <h2>{{ $t('live_detail.reviewTrade') }}</h2>
        <p>{{ selectedTrade.action }} · {{ selectedTrade.symbol }} · {{ selectedTrade.time }}</p>
        <p>{{ $t('live_detail.executionPrice') }} {{ selectedTrade.price }} · {{ $t('live_detail.quantity') }} {{ selectedTrade.quantity }}</p>
        <p v-if="tradeOutsideWindow" class="review-notice" role="status">{{ $t('live_detail.outsideReviewWindow') }}</p>
      </div>
      <div v-else-if="!messages.length" class="review-welcome">
        <van-icon name="chat-o" />
        <h2>{{ $t('reviewChat.welcome') }}</h2><p>{{ $t('reviewChat.welcomeHint') }}</p>
        <div class="review-prompts"><button v-for="key in prompts" :key="key" type="button" @click="usePrompt(key)">{{ $t('reviewChat.prompt.' + key) }}<van-icon name="arrow" /></button></div>
      </div>
      <article v-for="(message, index) in messages" :key="index" :class="['review-message', message.role]">
        <div class="review-role">
          {{ $t(message.role === 'user' ? 'reviewChat.you' : 'reviewChat.title') }}
          <span v-if="message.role === 'assistant'">{{ reviewPeriodLabel(message) }}</span>
        </div>
        <p v-if="message.role === 'user'" class="review-question">{{ message.content }}</p>
        <template v-else>
          <div v-if="message.content" class="review-answer">
            <template v-for="(block, blockIndex) in markdown(message.content)" :key="blockIndex">
              <div v-if="block.type === 'html'" v-html="block.html" />
              <pre v-else><code>{{ block.code || JSON.stringify(block.spec, null, 2) }}</code></pre>
            </template>
          </div>
          <p v-else class="review-notice" role="status">{{ $t('reviewChat.unavailable') }}</p>
          <details v-for="(proposal, proposalIndex) in message.proposals || []" :key="proposal.id || proposalIndex" class="review-proposal">
            <summary><strong>{{ proposal.title }}</strong><span>{{ $t('reviewChat.draft') }}</span></summary>
            <template v-if="proposal.kind === 'rule'"><p><code>{{ proposal.location }}</code></p><p v-html="highlightText(proposal.change)" /></template>
            <p v-else><code>{{ proposal.parameter }}</code> <b>{{ proposal.current_value }}</b> → <b>{{ proposal.proposed_value }}</b></p>
            <p v-if="proposal.value_basis" v-html="highlightText(proposal.value_basis)" />
            <dl><template v-for="field in ['reason', 'risk', 'validation', 'rollback']" :key="field"><dt>{{ $t('reviewChat.' + field) }}</dt><dd v-html="highlightText(proposal[field])" /></template></dl>
            <small>{{ $t('reviewChat.version') }} {{ proposal.source_version_id || '—' }} · {{ (proposal.evidence_refs || []).join(', ') }}</small>
          </details>
          <details v-if="message.context || references(message).length" class="review-evidence">
            <summary>{{ $t('reviewChat.evidence') }}<span v-if="message.context"> · {{ $t('reviewChat.version') }} {{ message.context.source_version_id || '—' }}</span></summary>
            <template v-if="message.context">
              <p>{{ formatTime(message.context.window?.start) }} — {{ formatTime(message.context.window?.end) }}</p>
              <p>{{ $t('reviewChat.coverage', { included: message.context.coverage?.trade_rows_included ?? '—', total: message.context.coverage?.trade_rows_total ?? '—', logs: message.context.coverage?.log_rows_included ?? '—' }) }}</p>
              <div v-if="message.context.coverage?.gaps?.length"><strong>{{ $t('reviewChat.gaps') }}</strong><ul><li v-for="gap in message.context.coverage.gaps" :key="gap">{{ gapLabel(gap) }}</li></ul></div>
              <code v-if="message.context.source_hash">{{ message.context.source_hash.slice(0, 12) }}</code>
            </template>
            <p v-if="references(message).length">{{ references(message).join(' · ') }}</p>
          </details>
          <AiUsageReceipt :usage="message.ai_usage" />
        </template>
      </article>
      <p v-if="loading" class="review-progress" role="status"><van-loading size="16" />{{ $t('reviewChat.working') }}</p>
      <div v-if="error" class="review-notice" role="alert"><p>{{ $t(error) }}</p><button v-if="error === 'reviewChat.historyFailed'" type="button" :disabled="busy" @click="loadHistory(!messages.length && !selectedTrade)">{{ $t('ai_parity.retry') }}</button></div>
      <AiUsageReceipt :usage="failedUsage" />
    </div>
    <div class="review-composer">
      <textarea ref="input" v-model="draft" rows="2" maxlength="6000" :disabled="busy || unsaved" :placeholder="$t('reviewChat.placeholder')" :aria-label="$t('reviewChat.placeholder')" @keydown.ctrl.enter.prevent="send" @keydown.meta.enter.prevent="send" />
      <div class="review-composer-tools"><AiModelPicker v-model="model" v-model:reasoning="reasoning" :disabled="busy" /><button class="review-send" type="button" :disabled="busy || unsaved || !draft.trim() || !model" :aria-label="$t('reviewChat.send')" @click="send"><van-icon name="arrow-up" /></button></div>
    </div>
    <van-popup v-model:show="historyOpen" teleport="body" position="bottom" round class="review-history-sheet">
      <header><h3>{{ $t('reviewChat.history') }}</h3><button type="button" :aria-label="$t('common.close')" @click="historyOpen = false"><van-icon name="cross" /></button></header>
      <button v-for="item in history" :key="item.id" type="button" :class="['review-history-item', { selected: Number(item.id) === Number(historyId) }]" @click="selectHistory(item.id)"><van-icon name="chat-o" /><span><strong>{{ item.question || $t('reviewChat.days', { days: item.lookback_days || 30 }) }}</strong><time>{{ formatTime(item.created_at) }}</time></span><van-icon v-if="Number(item.id) === Number(historyId)" name="success" /></button>
      <p v-if="!history.length" class="review-history-empty">{{ $t('reviewChat.historyEmpty') }}</p>
    </van-popup>
  </section>
</template>

<script>
import AiModelPicker from '@/components/AiModelPicker.vue'
import AiUsageReceipt from '@/components/AiUsageReceipt.vue'
import TradeOptionPicker from '@/components/TradeOptionPicker.vue'
import { strategyApi } from '@/api'
import { renderMobileMarkdown, escapeMarkdownHtml } from '@/utils/mobileMarkdown.mjs'
import { reviewAnswer, reviewReferences } from '@/utils/reviewAnswer'
import { highlightReviewValues } from '@/utils/reviewValueHighlight'

export default {
  name: 'StrategyReviewAssistant',
  components: { AiModelPicker, AiUsageReceipt, TradeOptionPicker },
  emits: ['back'],
  props: {
    strategyId: { type: Number, required: true },
    strategyName: { type: String, default: '' },
    trade: { type: Object, default: null }
  },
  data: () => ({
    viewportHeight: null, loadedName: '', selectedTrade: null,
    historyOpen: false, unsaved: false, draft: '', model: '', reasoning: '', lookbackDays: '30',
    messages: [], history: [], historyId: null, loading: false, historyLoading: false,
    error: '', failedUsage: null, sequence: 0, prompts: ['why', 'adjust', 'risk', 'validate']
  }),
  computed: {
    busy() { return this.loading || this.historyLoading },
    tradeOutsideWindow() {
      return this.selectedTrade?.timestamp != null && this.selectedTrade.timestamp < Date.now() - Number(this.lookbackDays) * 86400000
    },
    rangeOptions() { return [7, 30, 90].map(days => ({ value: String(days), label: this.$t('reviewChat.days', { days }) })) }
  },
  watch: {
    draft() { this.$nextTick(this.resizeDraft) },
    strategyId() { this.sequence++; this.loading = false; this.historyLoading = false; this.history = []; this.newConversation(); this.loadHistory(true) }
  },
  mounted() {
    this.syncViewport()
    window.visualViewport?.addEventListener('resize', this.syncViewport)
    if (!this.strategyName) this.loadName()
    if (this.trade) {
      this.selectedTrade = this.trade
      this.draft = this.$t('live_detail.tradePrompt', this.trade)
      if (this.tradeOutsideWindow) this.lookbackDays = '90'
    } else this.loadHistory(true)
  },
  beforeUnmount() {
    this.sequence++
    if (typeof window !== 'undefined') window.visualViewport?.removeEventListener('resize', this.syncViewport)
  },
  methods: {
    async loadName() {
      const id = this.strategyId
      try {
        const { data } = await strategyApi.getDetail(id, { suppressErrorToast: true })
        if (this.strategyId === id) this.loadedName = data?.strategy_name || data?.name || ''
      } catch { this.loadedName = '' }
    },
    syncViewport() {
      const viewport = window.visualViewport
      this.viewportHeight = viewport && viewport.scale === 1 ? Math.round(viewport.height) : null
    },
    resizeDraft() {
      const input = this.$refs.input
      if (!input) return
      input.style.height = 'auto'
      input.style.height = input.scrollHeight + 'px'
    },
    markdown(text) { return renderMobileMarkdown(reviewAnswer(text).text).map(block => block.type === 'html' ? { ...block, html: highlightReviewValues(block.html) } : block) },
    highlightText(text) { return highlightReviewValues(escapeMarkdownHtml(reviewAnswer(text).text)) },
    references: reviewReferences,
    reviewPeriodLabel(message) {
      if (message.role !== 'assistant') return ''
      const window = message.context?.window
      const elapsed = window?.start != null && window?.end != null ? window.end - window.start : 0
      const days = elapsed > 0 ? elapsed / 86400 : Number(message.lookback_days)
      const period = Number.isInteger(days) && days > 0 && days <= 365 ? this.$t('reviewChat.days', { days }) : ''
      const timestamp = message.created_at ?? window?.end
      const time = timestamp != null ? this.formatTime(timestamp) : ''
      return [period, time].filter(Boolean).join(' · ')
    },
    gapLabel(gap) { const key = 'strategyReviewV2.gap.' + gap; return this.$te(key) ? this.$t(key) : gap },
    formatTime(value) { if (value == null) return '—'; const date = new Date(typeof value === 'number' ? value * 1000 : value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(this.$i18n.locale) },
    usePrompt(key) { this.draft = this.$t('reviewChat.prompt.' + key); this.$nextTick(() => this.$refs.input?.focus()) },
    newConversation() {
      this.sequence++
      this.historyOpen = false
      this.messages = []
      this.historyId = null
      this.selectedTrade = null
      this.draft = ''
      this.error = ''
      this.failedUsage = null
      this.unsaved = false
    },
    scroll() {
      this.$nextTick(() => {
        const thread = this.$refs.thread
        if (thread) thread.scrollTop = thread.scrollHeight
      })
    },
    async openHistory() { const seq = this.sequence; await this.loadHistory(); if (seq === this.sequence && !this.error) this.historyOpen = true },
    async loadHistory(restore = false) {
      const seq = this.sequence
      this.historyLoading = true
      this.error = ''
      try {
        const res = await strategyApi.getReviewHistory(this.strategyId, { limit: 50 })
        if (seq !== this.sequence) return
        if (res?.code !== 1) throw new Error('history')
        this.history = Array.isArray(res.data) ? res.data : []
        if (restore && this.history.length) await this.selectHistory(this.history[0].id)
      } catch { if (seq === this.sequence) this.error = 'reviewChat.historyFailed' }
      finally { if (seq === this.sequence) this.historyLoading = false }
    },
    async selectHistory(id) {
      if (!id || this.loading) return
      const seq = ++this.sequence
      this.historyOpen = false
      this.historyLoading = true
      this.error = ''
      this.failedUsage = null
      try {
        const res = await strategyApi.getReviewHistory(this.strategyId, { report_id: id })
        if (seq !== this.sequence) return
        if (res?.code !== 1 || !res.data) throw new Error('history')
        const report = res.data
        this.historyId = report.history_id || id
        this.selectedTrade = null
        this.unsaved = false
        this.lookbackDays = String(report.lookback_days || 30)
        this.messages = Array.isArray(report.conversation) && report.conversation.length ? report.conversation : [{ role: 'assistant', lookback_days: report.lookback_days, created_at: report.generated_at, content: [report.ai?.summary, ...(report.ai?.issues || []).map(item => [item.interpretation, item.proposed_change, item.tradeoff].filter(Boolean).join('\n\n'))].filter(Boolean).join('\n\n'), ai_usage: report.ai_usage }]
        this.draft = ''
        this.scroll()
      } catch { if (seq === this.sequence) this.error = 'reviewChat.historyFailed' }
      finally { if (seq === this.sequence) this.historyLoading = false }
    },
    async send() {
      if (this.busy || this.unsaved || !this.draft.trim() || !this.model) return
      if (this.messages.length >= 40) { this.error = 'reviewChat.limit'; return }
      const seq = ++this.sequence
      const question = this.draft.trim()
      const previous = this.messages.slice()
      this.draft = ''; this.error = ''; this.failedUsage = null; this.loading = true
      this.messages.push({ role: 'user', content: question })
      this.scroll()
      try {
        const res = await strategyApi.generateReview(this.strategyId, { message: question, parent_report_id: this.historyId, lookback_days: Number(this.lookbackDays), include_ai: true, model: this.model, reasoning_choice: this.reasoning, language: this.$i18n.locale })
        if (seq !== this.sequence) return
        if (res?.code !== 1 || !Array.isArray(res.data?.conversation)) { this.failedUsage = res?.ai_usage || res?.data?.ai_usage; throw new Error('review') }
        this.messages = res.data.conversation
        this.historyId = res.data.history_id
        this.unsaved = !res.data.history_saved || !this.historyId
        if (this.unsaved) this.error = 'reviewChat.saveFailed'
        else await this.loadHistory()
        this.scroll()
      } catch (err) {
        if (seq !== this.sequence) return
        this.messages = previous; this.draft = question
        this.failedUsage = this.failedUsage || err.response?.data?.ai_usage || err.response?.data?.data?.ai_usage
        this.error = 'reviewChat.failed'
      } finally { if (seq === this.sequence) this.loading = false }
    }
  }
}
</script>

<style scoped src="./strategy-review-assistant.css"></style>
