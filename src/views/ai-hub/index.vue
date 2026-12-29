<template>
  <div class="ai-copilot-page" :class="{ landing: !messages.length }">
    <WorkspaceHeader :title="text.title">
      <template #actions>
        <button type="button" class="workspace-header-action" :disabled="sending" :aria-label="text.newChat" :title="text.newChat" @click="newChat"><van-icon name="plus" /></button>
        <button type="button" class="workspace-header-action" :aria-label="text.sessions" :title="text.sessions" @click="openHistoryDrawer"><van-icon name="clock-o" /></button>
      </template>
    </WorkspaceHeader>

    <div :class="['copilot-body', { empty: !messages.length }]">
      <div v-if="!messages.length" class="research-intro">
        <div class="welcome-card">
          <div class="welcome-intro">
            <img class="research-analyst" src="@/assets/research-analyst.png" alt="" />
            <div class="welcome-title-row">
              <h2>{{ $t('research_home.title') }}</h2>
              <p>{{ $t('research_home.subtitle') }}</p>
            </div>
          </div>
        </div>
      </div>
      <div v-if="messages.length" class="chat-panel">
        <div ref="messageList" class="message-list" @click="handleReadingClick">
          <div
            v-for="msg in messages"
            :key="msg.localId || msg.id"
            :class="['message-row', msg.role, { 'report-row': msg.report || msg.reportLoading || msg.reportError }]"
          >
            <div class="message-avatar"><img v-if="msg.role === 'assistant'" src="@/assets/brand-mark.png" :alt="$t('common.app_name')" /><img v-else-if="userAvatar" :src="userAvatar" :alt="userName" @error="$event.target.style.display = 'none'" /><van-icon v-else name="user-o" /></div>
            <div class="bubble-wrap">
              <div :class="['bubble', { 'report-bubble': msg.report || msg.reportLoading || msg.reportError }]">
                <div v-if="messageText(msg).items.length" class="sent-documents"><button v-for="(item, index) in messageText(msg).items" :key="index" type="button" @click="previewText = item"><van-icon name="description" /><strong>{{ item.name }}</strong><small>{{ item.format || 'TXT' }}<template v-if="item.coverage"> · {{ item.coverage.selected }}/{{ item.coverage.total }}</template></small></button></div>
                <div v-if="msg.attachments?.length" class="attachment-preview">
                  <button
                    v-for="att in msg.attachments"
                    :key="att.name || att.data_url"
                    type="button"
                    class="attachment-card"
                    @click="previewAttachment(att)"
                  >
                    <img v-if="isImageAttachment(att)" :src="att.data_url" :alt="att.name || text.imageAttached" />
                    <span class="attachment-fallback" v-else>
                      <van-icon name="photo-o" />
                    </span>
                    <em>
                      <van-icon name="photo-o" />
                      {{ att.name || text.imageAttached }}
                    </em>
                  </button>
                </div>
                <div
                  v-if="msg.report || msg.reportLoading || msg.reportError"
                  :class="['analysis-report-card', reportTone(msg.report), { loading: msg.reportLoading, error: msg.reportError }]"
                >
                  <div v-if="msg.reportLoading" class="report-loading">
                    <van-loading size="20" />
                    <span>{{ $t('ai_analysis.analyzing') }}</span>
                    <small>{{ $t('ai_analysis.please_wait') }}</small>
                  </div>
                  <div v-else-if="msg.reportError" class="report-error">
                    <van-icon name="warning-o" />
                    <strong>{{ $t('ai_analysis.error_tip') }}</strong>
                    <p>{{ msg.reportError }}</p>
                    <button type="button" @click="retryProfessionalAnalysis(msg)">
                      {{ $t('ai_analysis.retry') }}
                    </button>
                  </div>
                  <div v-else-if="!reportArtifact(msg.report)" class="report-error">
                    <van-icon name="warning-o" />
                    <strong>{{ $t('professional_report.contract_required') }}</strong>
                    <p>{{ $t('professional_report.contract_required_desc') }}</p>
                    <button type="button" @click="retryProfessionalAnalysis(msg)">
                      {{ $t('professional_report.regenerate') }}
                    </button>
                  </div>
                  <template v-else>
                    <ReportPublication :report="reportArtifact(msg.report)" :summary="reportSummary(msg.report)" compact />
                    <ReportResearchView :view="researchView(msg.report)" compact />
                    <div v-if="actionVisibility(msg.report).action && reportArtifact(msg.report).decision_profile?.decision" class="report-head">
                      <div>
                        <span>{{ $t('professional_report.trade_action') }}</span>
                        <strong>
                          {{ reportDecisionLabel(msg.report) }}
                          <small v-if="!researchView(msg.report)" :class="['report-bias', reportBiasTone(msg.report)]">{{ $t('professional_report.view.technical_bias') }} · {{ reportBiasLabel(msg.report) }}</small>
                        </strong>
                      </div>
                      <div v-if="actionVisibility(msg.report).confidence && reportConfidence(msg.report)" class="report-confidence" :title="$t('professional_report.model_strength')">
                        <span>{{ $t('professional_report.view.strength') }}</span>
                        <em>{{ reportConfidence(msg.report) }}</em>
                      </div>
                    </div>
                    <EquityEvidence v-if="reportEquity(msg.report)" :evidence="reportEquity(msg.report)" />
                    <details v-if="actionVisibility(msg.report).action && reportHasPlan(msg.report)" class="report-levels">
                      <summary>{{ $t(reportPlanIsCandidate(msg.report) ? 'professional_report.candidate_setup' : 'professional_report.risk_plan') }}</summary>
                      <div class="report-plan">
                        <div v-for="row in reportPlanRows(msg.report)" :key="row.label">
                          <span>{{ row.label }}</span>
                          <strong>{{ row.value }}</strong>
                        </div>
                        <div v-if="reportRiskReward(msg.report) !== '--'">
                          <span>{{ text.riskReward }}</span>
                          <strong>{{ reportRiskReward(msg.report) }}</strong>
                        </div>
                      </div>
                    </details>
                    <div v-if="actionVisibility(msg.report).action && reportHasRrWarning(msg.report)" class="report-rr-warning">
                      <van-icon name="warning-o" />
                      <span>{{ text.riskRewardWarning }}</span>
                    </div>
                    <div class="report-actions">
                      <button type="button" class="report-detail-button" @click="openFullReport(msg.report)">
                        <van-icon name="description" />
                        {{ $t('ai_analysis.detailed_title') }}
                      </button>
                      <button type="button" :disabled="!reportReferenceId(msg)" @click="askAboutReport(msg)">
                        <van-icon name="chat-o" />
                        {{ text.askReport }}
                      </button>
                    </div>
                  </template>
                </div>
                <div v-if="msg.content" class="markdown-body">
                  <template v-for="(block, idx) in renderMarkdown(messageText(msg).content)" :key="idx">
                    <div v-if="block.type === 'html'" v-html="block.html"></div>
                    <ResearchChart
                      v-else-if="block.type === 'chart'"
                      :spec="block.spec"
                      :label="text.statisticalChart"
                    />
                    <div v-else class="code-block">
                      <div class="code-head">
                        <span>{{ block.lang || 'code' }}</span>
                        <button type="button" @click="copyText(block.code)">
                          <van-icon name="records" />
                          {{ text.copy }}
                        </button>
                      </div>
                      <pre><code>{{ block.code }}</code></pre>
                    </div>
                  </template>
                </div>
                <div v-if="msg.streamWarning" class="stream-warning">
                  <van-icon name="warning-o" />
                  <span>{{ msg.streamWarning }}</span>
                </div>
                <van-loading v-if="msg.loading" size="18" />
                <ResearchTaskCard v-if="taskId(msg)" :task-id="taskId(msg)" @answer="msg.content = $event; scrollToBottom()" @usage="msg.taskAiUsage = $event" />
              </div>
              <div v-if="replyIssue(msg)" class="reply-issue" role="status">
                <span v-if="msg.request_status || msg.intent === 'interrupted'">{{ $t('ai_parity.' + replyIssue(msg)) }}</span>
                <button v-if="replyIssue(msg) === 'creditLimit'" type="button" @click="$router.push({ name: 'ProfileCredits' })">{{ $t('ai_parity.checkBalance') }}</button>
                <button v-if="editableQuestion(msg)" type="button" @click="composer = editableQuestion(msg); expandComposer()">{{ $t('ai_parity.editAgain') }}</button>
              </div>
              <div class="message-footer">
                <div v-if="canRateReply(msg)" class="answer-rating" role="group" :aria-label="$t('ai_parity.answerRating')">
                  <button
                    v-for="rating in ['helpful', 'unhelpful']"
                    :key="rating"
                    type="button"
                    :disabled="msg.savingFeedback"
                    :title="$t('ai_parity.' + rating)"
                    :aria-label="$t('ai_parity.' + rating)"
                    :aria-pressed="replyRating(msg) === rating"
                    @click="rateReply(msg, rating)"
                  >
                    <van-icon :name="replyRating(msg) === rating ? 'good-job' : 'good-job-o'" :class="{ 'thumb-down': rating === 'unhelpful' }" aria-hidden="true" />
                  </button>
                </div>
                <AiUsageReceipt v-if="msg.role === 'assistant'" :usage="messageAiUsage(msg)" /><button v-if="msg.role === 'assistant' && msg.content && !msg.loading" type="button" :aria-label="text.copy" @click="copyText(msg.content)"><van-icon name="records" /></button><time v-if="msg.created_at">{{ formatTime(msg.created_at) }}</time>
              </div>
              <EquityEvidence v-if="messageEquity(msg)" :evidence="messageEquity(msg)" />
              <div v-if="agentUsageItems(msg).length" class="agent-usage">
                <span class="agent-usage-title">
                  <van-icon name="cluster-o" />
                  {{ agentUsageLabel(msg) }}
                </span>
                <span
                  v-for="item in agentUsageItems(msg)"
                  :key="`${item.kind}-${item.id}`"
                  :class="['agent-usage-chip', `agent-usage-chip--${item.kind}`]"
                >
                  {{ item.label }}
                </span>
                <span v-for="row in marketObservationRows(msg)" :key="row" class="market-observation">{{ row }}</span>
              </div>
              <div v-if="visibleMessageActions(msg).length" class="action-strip">
                <button
                  v-for="action in visibleMessageActions(msg)"
                  :key="action.type + action.label"
                  type="button"
                  @click="handleCopilotAction(action)"
                >
                  {{ localizedActionLabel(action) }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="composer-wrap" :class="{ reading: readingMode, referencing: draftReferencedReportId }">
      <EquityEvidence
        v-if="dailyEquity(context)"
        :market="context.market"
        :symbol="context.symbol"
        @ready="equityVersion = $event"
        @disabled="equityVersion = $event"
        @reset="equityVersion = null"
      />
      <div class="ask-card" :class="{ compact: !messages.length && context.symbol && !composer && !attachments.length && !documents.length && !draftReferencedReportId }">
        <div v-if="!readingMode" :class="{ 'composer-top-row': messages.length }">
          <button type="button" class="context-chip" :aria-label="text.selectSymbol" @click="showSymbolPicker = true">
            <van-icon name="chart-trending-o" />
            <strong>{{ context.symbol || $t('assetHome.reviewScope') }}</strong>
            <span>{{ context.timeframe }}</span>
            <van-icon name="arrow-down" />
          </button>
          <div v-if="draftReferencedReportId" class="report-reference-chip" :title="text.reportReferenceReady">
            <van-icon name="link-o" />
            <span>{{ text.reportLinked }}</span>
            <button type="button" :aria-label="text.cancelReportReference" @click="clearReportReference">
              <van-icon name="cross" />
            </button>
          </div>
        </div>
        <button
          v-if="messages.length"
          type="button"
          class="composer-toggle"
          :aria-expanded="!readingMode"
          :aria-label="readingMode ? text.expandComposer : text.collapseComposer"
          @click="readingMode ? expandComposer() : collapseComposer()"
        >
          <van-icon :name="readingMode ? 'arrow-up' : 'arrow-down'" />
        </button>

        <span v-if="readingMode" class="composer-mark" aria-hidden="true">
          <van-icon :name="draftReferencedReportId || attachments.length || documents.length ? 'link-o' : 'edit'" />
        </span>
        <textarea
          ref="composerInput"
          :value="composer"
          :placeholder="$t('research_home.placeholder')"
          :aria-label="$t('research_home.placeholder')"
          :rows="readingMode ? 1 : 2"
          inputmode="text"
          enterkeyhint="send"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          @focus="composerExpanded = true"
          @compositionstart="handleComposerCompositionStart"
          @compositionend="handleComposerCompositionEnd"
          @input="handleComposerInput"
          @keydown="handleComposerKeydown"
          @paste="handlePaste"
        />

        <ResearchDocuments ref="documents" v-model:items="documents" />

        <div v-if="attachments.length" class="pending-attachments">
          <span v-for="att in attachments" :key="att.name" class="pending-chip">
            <van-icon name="photo-o" />
            {{ att.name }}
            <van-icon name="cross" @click="removeAttachment(att)" />
          </span>
        </div>

        <div class="composer-actions">
          <div class="left-actions">
            <button type="button" class="icon-action image" :disabled="sending" @click="triggerImageUpload" :aria-label="$t('ai_parity.attachment')">
              <van-icon name="link-o" />
            </button>
            <AiModelPicker v-model="selectedModel" v-model:reasoning="reasoning" :disabled="sending" />
            <button type="button" v-if="messages.length || !context.symbol" class="icon-action report-direct" :disabled="sending || !context.symbol" :title="$t('ai_parity.reportCost')" @click="confirmProfessionalAnalysis"><van-icon name="description" /><span>{{ $t('ai_parity.reportDirect') }}</span></button>
            <button type="button" class="memory-action" :aria-label="text.memoryTitle" @click="openMemoryPanel">
              <van-icon name="ellipsis" />
              <span class="sr-only">{{ text.memoryTitle }}</span>
              <em v-if="hasSessionMemory" aria-hidden="true"></em>
            </button>
          </div>
          <button
            type="button"
            class="send-action"
            :aria-label="text.send"
            :disabled="sending || !canSend"
            @click="sendMessage"
          >
            <van-loading v-if="sending" size="16" />
            <van-icon v-else name="arrow-up" />
          </button>
        </div>
      </div>
      </div>
      <section v-if="!messages.length && context.symbol" class="research-shortcuts">
        <header class="research-target">
          <h2>{{ text.selectSymbol }}</h2>
          <button type="button" @click="showSymbolPicker = true">{{ context.symbol }} <van-icon name="arrow-down" /></button>
        </header>
        <div class="starter-grid">
          <button v-for="example in examples" :key="example.key" type="button" @click="selectExample(example)">
            <van-icon :name="example.icon" />
            <b>{{ example.title }}</b><small>{{ example.description }}</small>
          </button>
          <button type="button" :disabled="sending" @click="confirmProfessionalAnalysis">
            <van-icon name="description" />
            <b>{{ $t('ai_parity.reportDirect') }}</b><small>{{ $t('ai_parity.reportCost') }}</small>
          </button>
        </div>
        <h2>{{ $t('research_home.tryAsking') }}</h2>
        <button class="sample-question" v-for="example in examples" :key="example.key" type="button" @click="selectExample(example)">
          {{ $t('research_home.' + example.key, { symbol: context.symbol }) }} <van-icon name="arrow" />
        </button>
      </section>
    </div>

    <input
      ref="fileInput"
      type="file"
      accept="image/png,image/jpeg,image/webp,.pdf,.docx,.csv,.xlsx"
      multiple
      hidden
      @change="onImageSelected"
    />

    <van-popup :show="!!previewText" position="bottom" round teleport="body" class="text-preview-sheet" @update:show="!$event && (previewText = null)"><header><strong>{{ previewText?.name }}</strong><button type="button" :aria-label="$t('ai_parity.close')" @click="previewText = null"><van-icon name="cross" /></button></header><pre>{{ previewText?.text }}</pre></van-popup>

    <SymbolPicker
      v-model:show="showSymbolPicker"
      :default-market="context.market"
      :title="text.selectSymbol"
      @pick="onSymbolPicked"
    />

    <van-popup
      v-model:show="showHistoryDrawer"
      position="right"
      class="history-popup"
      :style="{ width: 'min(360px, 88vw)', height: '100%' }"
      teleport="body"
      round
    >
      <div class="drawer-page">
        <div class="drawer-head">
          <span>{{ text.sessions }}</span>
          <van-icon name="cross" @click="showHistoryDrawer = false" />
        </div>
        <div v-if="loadingSessions" class="drawer-loading">
          <van-loading vertical>{{ text.loading }}</van-loading>
        </div>
        <div v-else class="drawer-body">
          <div v-if="!sessions.length" class="drawer-empty">
            <van-icon name="records" />
            <span>{{ text.noSessions }}</span>
          </div>
          <template v-else>
            <div
              v-for="session in sessions"
              :key="session.id"
              :class="['session-row', { active: Number(session.id) === Number(sessionId) }]"
            >
              <button type="button" class="session-main" @click="loadSession(session)">
                <strong>{{ session.title || text.newChat }}</strong>
                <em v-if="session.context_symbol">{{ [session.context_market, session.context_symbol].filter(Boolean).join(':') }}</em>
              </button>
              <div class="session-meta">
                <small>{{ formatTime(session.updated_at || session.created_at) }}</small>
                <button
                  type="button"
                  class="session-delete-btn"
                  :disabled="deletingSessionId === session.id"
                  :aria-label="text.deleteSession"
                  @click.stop="deleteSession(session)"
                >
                  <van-loading v-if="deletingSessionId === session.id" size="13" />
                  <van-icon v-else name="delete-o" />
                </button>
              </div>
            </div>
          </template>
        </div>
      </div>
    </van-popup>

    <van-popup
      v-model:show="memoryVisible"
      position="bottom"
      class="memory-popup"
      :style="{ maxHeight: '78vh' }"
      teleport="body"
      round
      safe-area-inset-bottom
    >
      <div class="memory-sheet">
        <div class="drawer-head">
          <span>{{ text.memoryTitle }}</span>
          <van-icon name="cross" @click="memoryVisible = false" />
        </div>
        <div v-if="loadingMemory" class="drawer-loading">
          <van-loading vertical>{{ text.loading }}</van-loading>
        </div>
        <template v-else>
          <section class="memory-section">
            <div class="memory-section-head">
              <div>
                <strong>{{ text.sessionMemory }}</strong>
                <small>{{ text.sessionMemoryHint }}</small>
              </div>
              <button v-if="sessionId" type="button" @click="clearCurrentSessionMemory">{{ text.clearMemory }}</button>
            </div>
            <div v-if="hasSessionMemory" class="memory-summary-grid">
              <div><span>{{ text.memoryTarget }}</span><strong>{{ sessionMemoryTarget }}</strong></div>
              <div><span>{{ text.memoryWorkflow }}</span><strong>{{ sessionMemoryWorkflow }}</strong></div>
            </div>
            <div v-if="sessionMemoryConstraints.length" class="memory-constraints">
              <span v-for="item in sessionMemoryConstraints" :key="item">{{ item }}</span>
            </div>
            <div v-if="latestContextUsage" class="context-usage-grid">
              <div><span>{{ text.inputTokens }}</span><strong>{{ latestContextUsage.estimated_input_tokens || 0 }}</strong></div>
              <div><span>{{ text.historyCount }}</span><strong>{{ latestContextUsage.history_message_count || 0 }}</strong></div>
              <div><span>{{ text.memoryCount }}</span><strong>{{ latestContextUsage.memory_count || 0 }}</strong></div>
              <div><span>{{ text.contextState }}</span><strong>{{ latestContextUsage.context_truncated ? text.contextCompacted : text.contextNormal }}</strong></div>
            </div>
            <div v-if="!hasSessionMemory && !latestContextUsage" class="memory-empty">{{ text.sessionMemoryEmpty }}</div>
          </section>

          <section class="memory-section">
            <div class="memory-section-head">
              <div>
                <strong>{{ text.longTermMemory }}</strong>
                <small>{{ text.longTermMemoryHint }}</small>
              </div>
            </div>
            <div v-if="!userMemories.length" class="memory-empty">{{ text.longTermMemoryEmpty }}</div>
            <div v-else class="long-term-memory-list">
              <div v-for="item in userMemories" :key="item.id" class="long-term-memory-item">
                <input v-model="item.title" :aria-label="text.memoryTitleField">
                <textarea v-model="item.content" rows="2" :aria-label="text.memoryContentField"></textarea>
                <div>
                  <button type="button" @click="saveMemory(item)">{{ text.saveMemory }}</button>
                  <button type="button" class="danger" @click="removeMemory(item)">{{ text.deleteMemory }}</button>
                </div>
              </div>
            </div>
          </section>
        </template>
      </div>
    </van-popup>
  </div>
</template>

<script>
import { showConfirmDialog, showImagePreview, showToast } from 'vant'
import './mobile-parity.css'
import {
  aiAnalysisApi,
  aiChatApi,
  klineApi
} from '@/api'
import { useAiAnalysisStore, useUserStore } from '@/stores'
import AiModelPicker from '@/components/AiModelPicker.vue'
import WorkspaceHeader from '@/components/WorkspaceHeader.vue'
import AiUsageReceipt from '@/components/AiUsageReceipt.vue'
import ResearchDocuments from '@/components/ResearchDocuments.vue'
import ResearchTaskCard from '@/components/ResearchTaskCard.vue'
import { messageAiUsage } from '@/utils/aiUsageDisplay'
import { createRequestKey } from '@/utils/requestKey'
import { appendPastedText, splitPastedText, isLongPaste } from '@/utils/documents/pastedText.mjs'
import { documentPayloads, DOCUMENT_LIMITS } from '@/utils/documents/documentChunks.mjs'
import SymbolPicker from '@/components/SymbolPicker.vue'
import ResearchChart from '@/components/ResearchChart.vue'
import EquityEvidence from '@/components/EquityEvidence.vue'
import { resolveProfessionalTask } from '@/utils/professionalTask.mjs'
import ReportPublication from '@/components/ReportPublication.vue'
import ReportResearchView from '@/components/ReportResearchView.vue'
import { renderMobileMarkdown } from '@/utils/mobileMarkdown.mjs'
import {
  formatReportPrice,
  professionalReportArtifact,
  professionalReportEnvelope,
  reportActionVisibility,
  reportHasRiskRewardWarning,
  reportHasTradingLevels,
  reportInstrument,
  reportResearchView,
  reportRiskReward as professionalRiskReward
} from '@/utils/professionalReport'


export default {
  name: 'AiHub',
  components: { EquityEvidence, WorkspaceHeader, SymbolPicker, ResearchChart, ReportPublication, ReportResearchView, AiModelPicker, AiUsageReceipt, ResearchDocuments, ResearchTaskCard },
  data() {
    return {
      equityVersion: null,
      chatController: new AbortController(),
      context: {
        market: 'Crypto',
        symbol: 'BTC/USDT',
        timeframe: '1H'
      },
      composer: '',
      composerExpanded: false,
      messages: [],
      attachments: [],
      documents: [],
      previewText: null,
      selectedModel: '',
      reasoning: '',
      sending: false,
      sessionId: null,
      sessionLoadToken: 0,
      sessions: [],
      loadingSessions: false,
      deletingSessionId: null,
      showHistoryDrawer: false,
      showSymbolPicker: false,
      memoryVisible: false,
      loadingMemory: false,
      sessionMemory: { summary: {}, recent_requests: [], version: 0 },
      userMemories: [],
      contextUsage: null,
      draftReferencedReportId: null,
      isComposerComposing: false,
      composerTask: null,
      contextQuote: { price: null, changePercent: null },
      quoteTimer: null
    }
  },
  computed: {
    text() { return this.$tm('ai_chat') },
    userAvatar() { return useUserStore().userInfo?.avatar || '' },
    userName() { return useUserStore().userInfo?.nickname || useUserStore().userInfo?.username || '' },
    readingMode() { return this.messages.length > 0 && !this.composerExpanded },
    canSend() {
      return !this.documents.some(item => item.status !== 'ready') && Boolean((this.composer || '').trim() || this.attachments.length || this.documents.length)
    },
    sessionMemorySummary() {
      return this.sessionMemory?.summary?.summary || this.sessionMemory?.summary || {}
    },
    hasSessionMemory() {
      return Boolean(Object.keys(this.sessionMemorySummary || {}).length)
    },
    sessionMemoryTarget() {
      const target = this.sessionMemorySummary?.selected_target || {}
      return [target.market, target.symbol].filter(Boolean).join(':') || '--'
    },
    sessionMemoryWorkflow() {
      return this.sessionMemorySummary?.active_workflow || '--'
    },
    sessionMemoryConstraints() {
      return Array.isArray(this.sessionMemorySummary?.stable_constraints)
        ? this.sessionMemorySummary.stable_constraints.slice(0, 6)
        : []
    },
    latestContextUsage() {
      return this.contextUsage || this.sessionMemory?.recent_requests?.[0] || null
    },
    examples() {
      const target = [this.context.market, this.context.symbol].filter(Boolean).join(':')
      return [
        { key: 'diagnose', icon: 'chart-trending-o', title: this.text.quickDiagnose, description: this.text.quickDiagnoseDesc },
        { key: 'news', icon: 'newspaper-o', title: this.text.quickNews, description: this.text.quickNewsDesc },
        { key: 'risk', icon: 'warning-o', title: this.text.quickRisk, description: this.text.quickRiskDesc }
      ].map(example => ({ ...example, prompt: this.$t('research_home.prompts.quick_' + example.key, { target }) }))
    }
  },
  mounted() {
    this.applyRouteContext()
    this.refreshContextQuote()
    this.startQuoteRefresh()
  },
  activated() {
    this.applyRouteContext()
    this.refreshContextQuote()
    this.startQuoteRefresh()
  },
  deactivated() {
    this.composerExpanded = false
    this.stopQuoteRefresh()
  },
  beforeUnmount() {
    this.chatController.abort()
    this.stopQuoteRefresh()
  },
  methods: {
    messageAiUsage,
    messageText(message) { return splitPastedText(message.content) },
    taskId(message) { return String((message.actions || []).find(action => action.type === 'agent_task')?.payload?.task_id || '') },
    handlePaste(event) {
      const value = event.clipboardData?.getData('text/plain')
      if (isLongPaste(value)) { event.preventDefault(); this.$refs.documents.addText(value) }
    },
    selectExample(example) {
      this.clearReportReference()
      this.composer = example.prompt
      this.composerTask = { key: example.key, prompt: example.prompt.trim(), market: this.context.market, symbol: this.context.symbol }
      this.$nextTick(() => this.$refs.composerInput?.focus())
    },
    applyRouteContext() {
      const query = this.$route?.query || {}
      const key = String(query.copilotPromptKey || '')
      if (query.fromPortfolio === '1' && key.startsWith('qd_copilot_review_')) {
        const prompt = sessionStorage.getItem(key)
        if (!prompt) return
        sessionStorage.removeItem(key)
        const next = { ...query }
        delete next.copilotPromptKey
        delete next.fromPortfolio
        delete next.holdingScope
        this.$router.replace({ path: this.$route.path, query: next })
        if (this.sending) return showToast(this.$t('assetHome.reviewBusy'))
        const unsent = this.composer || this.attachments.length || this.documents.length || this.draftReferencedReportId
        if (unsent && !window.confirm(this.$t('assetHome.reviewConflict'))) return
        this.newChat()
        this.context = { market: '', symbol: '', timeframe: '' }
        this.contextQuote = { price: null, changePercent: null }
        if (['paper', 'live'].includes(query.holdingScope)) {
          this.composerTask = { portfolioReviewScope: query.holdingScope, prompt: prompt.trim() }
        }
        this.composer = prompt
        this.$nextTick(() => this.$refs.composerInput?.focus())
        return
      }
      if (query.market || query.symbol) this.checkReportTarget(query.market, query.symbol)
      if (query.market || query.symbol || query.timeframe) this.selectTimeframe(query.market || this.context.market, query.timeframe)
      if (query.market || query.symbol) delete this.context.instrument
      if (query.market) this.context.market = String(query.market)
      if (query.symbol) this.context.symbol = String(query.symbol)
      if (query.fromPortfolio === '1' && query.market && query.symbol && ['live', 'paper'].includes(query.holdingScope)) {
        this.context.holding = {
          market: this.context.market, symbol: this.context.symbol,
          holding_scope: query.holdingScope, market_type: query.market_type === 'swap' ? 'swap' : 'spot'
        }
      } else if (query.market || query.symbol) delete this.context.holding
    },
    async refreshContextQuote() {
      const { market, symbol } = this.context
      if (!market || !symbol) return
      const current = () => market === this.context.market && symbol === this.context.symbol
      try {
        const response = await klineApi.getPrice({ market, symbol })
        if (!current()) return
        const row = response?.data || {}
        const change = row.changePercent ?? row.change_percent ?? row.change_rate
        this.contextQuote = {
          price: Number.isFinite(Number(row.price)) && Number(row.price) > 0 ? Number(row.price) : null,
          changePercent: change != null && change !== '' && Number.isFinite(Number(change)) ? Number(change) : null
        }
      } catch {
        if (current()) this.contextQuote = { price: null, changePercent: null }
      }
    },
    startQuoteRefresh() {
      this.stopQuoteRefresh()
      this.quoteTimer = window.setInterval(() => this.refreshContextQuote(), 20000)
    },
    stopQuoteRefresh() {
      if (this.quoteTimer) window.clearInterval(this.quoteTimer)
      this.quoteTimer = null
    },
    formatMarketPrice(value, instrument = this.context) {
      return formatReportPrice(value, instrument, this.$i18n.locale)
    },
    newChat() { if (this.sending) return; this.$refs.documents?.clear(); this.sessionId = null; this.messages = []; this.composer = ''; this.attachments = []; this.composerTask = null; this.draftReferencedReportId = null; this.sessionMemory = null; this.contextUsage = null; this.sessionLoadToken++ },
    renderMarkdown(content) {
      return renderMobileMarkdown(content, {
        series: this.text.chartSeries,
        line: this.text.chartLine,
        bar: this.text.chartBar
      })
    },
    async copyText(text) {
      const value = String(text || '')
      if (!value) return
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value)
        } else {
          const textarea = document.createElement('textarea')
          textarea.value = value
          textarea.style.position = 'fixed'
          textarea.style.opacity = '0'
          document.body.appendChild(textarea)
          textarea.select()
          document.execCommand('copy')
          document.body.removeChild(textarea)
        }
        showToast(this.text.copied)
      } catch (err) {
        showToast({ message: this.text.copyFailed, type: 'fail' })
      }
    },
    taskPrompt(task) {
      const target = [this.context.market, this.context.symbol].filter(Boolean).join(':')
      const key = ['diagnose', 'research', 'technical', 'plan', 'chart', 'news', 'macro', 'radar'].includes(task.key) ? task.key : 'diagnose'
      return this.$t('research_home.prompts.' + key, { target })
    },
    expandComposer() {
      this.composerExpanded = true
      this.$nextTick(() => this.$refs.composerInput?.focus({ preventScroll: true }))
    },
    collapseComposer() {
      this.$refs.composerInput?.blur()
      this.composerExpanded = false
    },
    handleReadingClick(event) {
      if (!this.composerExpanded || event.target.closest('button, a, summary, input, textarea, select')) return
      this.collapseComposer()
    },
    handleComposerCompositionStart() {
      this.isComposerComposing = true
    },
    handleComposerCompositionEnd(event) {
      this.isComposerComposing = false
      this.composer = event?.target?.value ?? ''
      this.composerTask = null
    },
    handleComposerInput(event) {
      if (this.isComposerComposing || event?.isComposing) return
      this.composer = event?.target?.value ?? ''
      this.composerTask = null
    },
    handleComposerKeydown(event) {
      if (event.key !== 'Enter' || event.shiftKey) return
      if (this.isComposerComposing || event.isComposing || event.keyCode === 229) return
      event.preventDefault()
      this.sendMessage()
    },
    activeComposerTask(content, attachments) {
      const task = this.composerTask
      if (!task?.prompt || task.prompt !== content.trim() || attachments.length) return null
      if (task.key && (task.market !== this.context.market || task.symbol !== this.context.symbol)) return null
      return task
    },
    async sendMessage() {
      if (!this.canSend || this.sending) {
        if (!this.canSend) showToast({ message: this.text.promptNeeded, type: 'fail' })
        return
      }
      if (this.documents.some(item => !item.document?.selectedIds.length)) { showToast(this.$t('ai_parity.noSelection')); return }
      const content = appendPastedText((this.composer || '').trim(), documentPayloads(this.documents.map(item => item.document)))
      if (content.length > DOCUMENT_LIMITS.messageCharacters) { showToast(this.$t('ai_parity.textLimit')); return }
      const outboundAttachments = this.attachments.slice()
      const task = this.activeComposerTask(content, outboundAttachments)
      const referencedReportId = this.draftReferencedReportId
      this.composerTask = null
      const userMsg = {
        localId: `u-${Date.now()}`,
        role: 'user',
        created_at: new Date().toISOString(),
        content: content || this.text.imageAttached,
        attachments: outboundAttachments
      }
      const pendingMsg = {
        localId: `a-${Date.now()}`,
        role: 'assistant',
        created_at: new Date().toISOString(),
        content: this.text.sending,
        loading: true
      }
      this.messages.push(userMsg, pendingMsg)
      this.collapseComposer()
      this.composer = ''
      this.attachments = []
      this.$refs.documents?.clear()
      this.sending = true
      this.scrollToBottom()
      try {
        if (task?.mode === 'analysis') {
          pendingMsg.content = ''
          pendingMsg.loading = false
          pendingMsg.reportLoading = true
          pendingMsg.reportTarget = this.analysisTarget()
          pendingMsg.report = await this.fetchProfessionalAnalysis(pendingMsg.reportTarget)
          pendingMsg.reportError = ''
        } else {
          const payload = {
            model: this.selectedModel || undefined,
            reasoning_choice: this.reasoning || undefined,
            request_key: createRequestKey(),
            session_id: this.sessionId,
            message: content,
            attachments: outboundAttachments,
            language: this.$i18n?.locale || 'zh-CN',
            referenced_report_id: referencedReportId || null,
            context: {
              ...this.buildChatContext(),
              ...(task?.portfolioReviewScope
                ? { portfolio_review_scope: task.portfolioReviewScope } : {}),
              selected_task: task?.key || null
            }
          }
          await this.sendMessageReliable(payload, pendingMsg)
          if (this.chatController.signal.aborted) return
          if (this.draftReferencedReportId === referencedReportId) this.draftReferencedReportId = null
          await this.loadSessionMemory()
        }
      } catch (err) {
        if (pendingMsg.reportLoading) {
          pendingMsg.reportError = this.professionalAnalysisError(err)
        } else {
          const failureCode = err?.streamErrorType || err?.response?.data?.error_code || 'stream_failed'
          this.updatePendingMessage(pendingMsg, {
            failureCode,
            content: this.$t('ai_parity.' + this.replyIssue({ failureCode })),
            ai_usage: err?.response?.data?.ai_usage || err?.ai_usage || null,
            loading: false
          })
        }
      } finally {
        this.updatePendingMessage(pendingMsg, { loading: false, reportLoading: false })
        this.sending = false
        if (this.nearLatestReply()) this.scrollToBottom()
      }
    },
    replyIssue(msg) {
      if (msg.intent === 'interrupted') return 'partialAnswer'
      const code = msg.request_status || msg.failureCode
      if (!code || ['stop', 'delegated', 'completed'].includes(code)) return ''
      if (['insufficient_credits', 'meter_budget_exceeded'].includes(code)) return 'creditLimit'
      if (code === 'meter_input_limit') return 'shortenInput'
      if (code === 'rate_limit_exceeded') return 'rateLimited'
      if (code === 'timeout') return 'timedOut'
      if (code === 'accepted') return 'unfinished'
      if (code === 'length') return 'partialAnswer'
      if (code === 'routing_unavailable') return 'routingUnavailable'
      return 'requestInterrupted'
    },
    editableQuestion(msg) {
      if (this.sending || this.composer || this.attachments.length || this.draftReferencedReportId ||
          this.documents.length || this.composerTask ||
          msg.intent === 'interrupted' || ['length', 'accepted'].includes(msg.request_status)) return ''
      const question = msg.role === 'user' ? msg : this.messages[this.messages.indexOf(msg) - 1]
      if (!question || question.role !== 'user' || question.attachments?.length ||
          question.referenced_report_id || question.referencedReportId || !question.content ||
          question.content.includes('[QuantDinger pasted text attachments')) return ''
      return question.content
    },
    canRateReply(msg) {
      return msg.role === 'assistant' && !!msg.content && Number.isInteger(msg.id) && msg.id > 0 &&
        !msg.loading && !msg.isThinking && !msg.report && !msg.reportError && !msg.streamWarning &&
        !msg.failureCode && !msg.routingFailed && !['interrupted', 'platform_agent', 'setup_guide'].includes(msg.intent)
    },
    replyRating(msg) {
      return ['inaccurate', 'off_topic', 'incomplete', 'slow'].includes(msg.feedback) ? 'unhelpful' : msg.feedback
    },
    async rateReply(msg, rating) {
      if (msg.savingFeedback || !this.canRateReply(msg) || rating === this.replyRating(msg)) return
      msg.savingFeedback = true
      try {
        const result = await aiChatApi.feedback(msg.id, rating)
        if (result?.code !== 1) throw new Error('feedback')
        msg.feedback = rating
      } catch (_) {
        showToast(this.$t('ai_parity.ratingFailed'))
      } finally {
        msg.savingFeedback = false
      }
    },
    extractStreamText(data) {
      if (typeof data === 'string') return data
      if (!data || typeof data !== 'object') return ''
      return String(
        data.text ??
        data.delta ??
        data.content ??
        data.message ??
        data.answer ??
        ''
      )
    },
    updatePendingMessage(pendingMsg, patch) {
      const index = this.messages.findIndex((msg) =>
        msg.localId === pendingMsg.localId || (pendingMsg.id && msg.id === pendingMsg.id)
      )
      if (index < 0) {
        Object.assign(pendingMsg, patch)
        return pendingMsg
      }
      const nextMsg = { ...this.messages[index], ...patch }
      this.messages.splice(index, 1, nextMsg)
      Object.assign(pendingMsg, nextMsg)
      return nextMsg
    },
    nearLatestReply() {
      const list = this.$refs?.messageList
      return !list || list.scrollHeight - list.scrollTop - list.clientHeight <= 48
    },
    async revealStreamText(pendingMsg, text) {
      if (!text) return
      const following = this.nearLatestReply()
      this.updatePendingMessage(pendingMsg, { content: (pendingMsg.content || '') + text, loading: false })
      await this.$nextTick()
      if (following) this.scrollToBottom()
    },
    async sendMessageStream(payload, pendingMsg) {
      let hasContent = false
      let streamAccepted = false
      try {
        const streamResult = await aiChatApi.streamMessage(payload, async (event, data) => {
          if (data?.ai_usage) this.updatePendingMessage(pendingMsg, { ai_usage: data.ai_usage })
          if (event === 'accepted' || event === 'meta') {
            streamAccepted = true
            this.sessionId = data?.session_id || this.sessionId
            if (data?.context_usage || data?.contextUsage) {
              this.contextUsage = data.context_usage || data.contextUsage
            }
            return
          }
          if (['delta', 'message', 'content'].includes(event)) {
            const text = this.extractStreamText(data)
            if (!text) return
            if (!hasContent) {
              this.updatePendingMessage(pendingMsg, { content: '', loading: false })
              hasContent = true
            }
            await this.revealStreamText(pendingMsg, text)
            return
          }
          if (event === 'replace') {
            const text = this.extractStreamText(data)
            if (!text) throw new Error(this.text.generateFailed)
            hasContent = true
            this.updatePendingMessage(pendingMsg, {
              content: text,
              loading: false,
              streamWarning: ''
            })
            return
          }
          if (event === 'warning') {
            streamAccepted = true
            this.updatePendingMessage(pendingMsg, {
              loading: false,
              streamWarning: data?.code === 'output_limit'
                ? this.text.outputLimit
                : (data?.msg || this.text.streamIncomplete)
            })
            return
          }
          if (event === 'done') {
            streamAccepted = true
            this.sessionId = data?.session_id || this.sessionId
            this.updatePendingMessage(pendingMsg, { id: data?.message_id || pendingMsg.id, ai_usage: data?.ai_usage || pendingMsg.ai_usage })
            if (data?.context_usage || data?.contextUsage) {
              this.contextUsage = data.context_usage || data.contextUsage
            }
            const finalText = this.extractStreamText(data)
            if (finalText && !hasContent) {
              this.updatePendingMessage(pendingMsg, { content: '', loading: false })
              hasContent = true
              await this.revealStreamText(pendingMsg, finalText)
            }
            if (data?.actions) {
              this.updatePendingMessage(pendingMsg, { actions: this.filterMobileActions(data.actions || []) })
            }
            return
          }
          if (event === 'error') {
            streamAccepted = true
            this.updatePendingMessage(pendingMsg, { ai_usage: data?.ai_usage || pendingMsg.ai_usage })
            const streamError = new Error(data?.msg || data?.message || this.text.generateFailed)
            streamError.streamErrorType = data?.error_code || (data?.msg === 'researchTask.routingUnavailable'
              ? 'routing_unavailable'
              : data?.error_type || '')
            throw streamError
          }
        }, this.chatController?.signal)
        if (!streamResult?.completed) {
          throw new Error(this.text.streamIncomplete)
        }
      } catch (error) {
        if (error && typeof error === 'object') {
          error.streamHasContent = hasContent
          error.streamAccepted = streamAccepted
        }
        throw error
      }
      if (!hasContent && pendingMsg.content === this.text.sending) {
        throw new Error(this.text.generateFailed)
      }
    },
    async sendMessageReliable(payload, pendingMsg) {
      try {
        await this.sendMessageStream(payload, pendingMsg)
        return
      } catch (error) {
        if (this.chatController?.signal.aborted) throw error
        if (error?.streamAccepted || error?.streamHasContent) {
          const hasContent = Boolean(String(pendingMsg.content || '').trim()) && pendingMsg.content !== this.text.sending
          const routingUnavailable = error.streamErrorType === 'routing_unavailable'
          const failureCode = error.streamErrorType || 'stream_failed'
          const failureText = error.streamErrorType && !routingUnavailable
            ? this.$t('ai_parity.' + this.replyIssue({ failureCode }))
            : this.$t(routingUnavailable ? 'ai_parity.routingUnavailable' : 'ai_parity.requestFailed')
          this.updatePendingMessage(pendingMsg, {
            failureCode,
            content: hasContent ? pendingMsg.content : failureText,
            loading: false,
            streamWarning: hasContent ? failureText : ''
          })
          return
        }
        if (error?.streamErrorType) throw error
        if (![404, 405, 501].includes(error?.status)) throw error
        this.updatePendingMessage(pendingMsg, {
          content: this.text.sending,
          loading: true,
          actions: []
        })
      }

      const response = await aiChatApi.sendMessage({
        ...payload,
        session_id: this.sessionId || payload.session_id
      })
      const data = response?.data || {}
      const reply = String(data.reply || data.answer || '').trim()
      if (!reply) throw new Error(this.text.generateFailed)

      this.sessionId = data.session_id || this.sessionId
      if (data.context_usage || data.contextUsage) {
        this.contextUsage = data.context_usage || data.contextUsage
      }
      this.updatePendingMessage(pendingMsg, {
        id: data.message_id || pendingMsg.id,
        ai_usage: data.ai_usage || response.ai_usage || null,
        content: '',
        loading: false,
        actions: this.filterMobileActions(data.actions || [])
      })
      await this.revealStreamText(pendingMsg, reply)
    },
    isUnsupportedMobileAction(action) {
      const payload = action?.payload || {}
      const signature = [
        action?.type,
        action?.path,
        action?.workflow,
        payload.intent,
        payload.path,
        payload.workflow,
        payload.target_type
      ].filter(Boolean).join(' ').toLowerCase()
      return /backtest|generate[-_]?(code|strategy)|code[-_]?(edit|editor|generation)|source[-_]?edit|script[-_]?(edit|editor)|indicator[-_]?research|strategy[-_]?research|publish|compile|strategy-ide|indicator-ide|backtest-center/.test(signature)
    },
    filterMobileActions(actions) {
      return (actions || []).filter((action) => action && (['agent_task', 'ai_usage_receipt'].includes(action.type) || !this.isUnsupportedMobileAction(action)))
    },
    agentUsageAction(message) {
      const actions = Array.isArray(message?.actions) ? message.actions : []
      return actions.find((action) => action?.type === 'agent_usage') || null
    },
    messageEquity(msg) {
      if (msg?.report || msg?.role !== 'assistant') return null
      return this.agentUsageAction(msg)?.payload?.equity || null
    },
    marketObservationRows(msg) {
      const rows = this.agentUsageAction(msg)?.payload?.observations
      if (!Array.isArray(rows)) return []
      const stamp = value => {
        const t = Date.parse(value)
        return Number.isFinite(t) ? new Date(t).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, 'Z') : ''
      }
      return [...new Set(rows.slice(0, 12).map(row => {
        const start = stamp(row?.interval?.open || row?.observed_at_utc)
        if (!start || !row?.symbol) return ''
        const end = stamp(row.interval?.close_exclusive)
        const reference = row.reference_only ? this.$t('ai_parity.referenceOnly') : ''
        return [row.symbol, row.venue, row.source, row.timeframe, end ? start + ' → ' + end : start, reference]
          .filter(Boolean).join(' · ')
      }).filter(Boolean))]
    },
    agentUsageItems(message) {
      const payload = this.agentUsageAction(message)?.payload || {}
      const seen = new Set()
      const normalize = (items, kind) => (Array.isArray(items) ? items : [])
        .map((item) => ({
          kind,
          id: String(item?.id || '').trim(),
          label: String(item?.label || item?.id || '').trim()
        }))
        .filter((item) => {
          const key = `${item.kind}:${item.id}`
          if (!item.id || !item.label || seen.has(key)) return false
          seen.add(key)
          return true
        })
      return [
        ...normalize(payload.skills, 'skill'),
        ...normalize(payload.tools, 'tool')
      ].slice(0, 8)
    },
    agentUsageLabel(message) {
      return this.agentUsageAction(message)?.label || this.text.usedThisTurn
    },
    visibleMessageActions(message) {
      const actions = Array.isArray(message?.actions) ? message.actions : []
      return actions.filter((action) => !['agent_usage', 'agent_task', 'ai_usage_receipt'].includes(action?.type))
    },
    localizedActionLabel(action) {
      const type = String(action?.type || '').toLowerCase()
      const label = String(action?.label || '').trim()
      if (['share', 'share_report', 'report_share'].includes(type)) return this.text.shareReport
      if (['export', 'pdf', 'export_pdf', 'export_report', 'report_export'].includes(type)) return this.text.exportReport
      if (['ask_report', 'follow_up'].includes(type)) return this.text.askReport
      return label || type
    },
    mobileActionRoute(action) {
      const payload = action?.payload || {}
      const strategyId = payload.strategy_id || payload.strategyId
      if (strategyId) return { name: 'StrategyDetail', params: { id: strategyId } }

      const indicatorId = payload.indicator_id || payload.indicatorId || payload.asset_id || payload.assetId
      if (indicatorId) return { name: 'MarketIndicatorDetail', params: { id: indicatorId } }

      const path = String(action?.path || payload.path || '').split('?')[0].replace(/\/+$/, '')
      const routeMap = {
        '/strategy-center': { name: 'Trading' },
        '/portfolio': { name: 'Trading' },
        '/indicator-community': { name: 'Market' },
        '/strategy-market': { name: 'Market' },
        '/broker-accounts': { name: 'CredentialList' },
        '/billing': { name: 'ProfileCredits' },
        '/profile': { name: 'Profile' },
        '/ai-analysis': { name: 'AiAnalysis' }
      }
      return routeMap[path] || null
    },
    handleCopilotAction(action) {
      if (this.isUnsupportedMobileAction(action)) {
        showToast({ message: this.text.desktopOnly, type: 'fail' })
        return
      }

      const route = this.mobileActionRoute(action)
      if (route) {
        this.$router.push(route)
        return
      }

      const type = String(action.type || '').toLowerCase()
      if (['analysis', 'professional_analysis', 'fast_analysis'].includes(type)) {
        this.runProfessionalAnalysis()
      } else {
        this.composer = action.payload?.prompt || action.label || ''
        this.expandComposer()
      }
    },
    researchTimeframe(market, timeframe) {
      const period = String(timeframe || '').trim()
      if (['USStock', 'HKStock'].includes(market) && (!period || period.toUpperCase() === '1D')) return '1D'
      return period
    },
    selectTimeframe(market, timeframe) {
      const period = this.researchTimeframe(market, timeframe)
      if (period) this.context.timeframe = period
      else if (this.dailyEquity(this.context)) this.context.timeframe = '1H'
    },
    dailyEquity(ctx) {
      return Boolean(ctx?.symbol && ['USStock', 'HKStock'].includes(ctx.market) && this.researchTimeframe(ctx.market, ctx.timeframe) === '1D')
    },
    snapshotFor(target, professional = false) {
      if (!this.dailyEquity(target)) return {}
      const current = this.equityVersion
      const version = current?.market === target.market && current.symbol === target.symbol ? current : null
      if (version?.disabled) return {}
      return {
        ...(professional ? { use_equity_context: true } : {}),
        ...(version?.id && (version.expiresAt == null || version.expiresAt > Date.now()) ? { equity_snapshot_id: version.id } : {})
      }
    },
    analysisTarget() {
      return {
        ...this.context.instrument,
        market: this.context.market || 'Crypto',
        symbol: (this.context.symbol || '').trim(),
        timeframe: this.researchTimeframe(this.context.market, this.context.timeframe) || '4h'
      }
    },
    messagePersistContent(message) {
      if (!message) return ''
      const content = String(message.content || '').trim()
      if (content) return content
      if (message.report) {
        const report = professionalReportArtifact(message.report) || {}
        const instrument = report.instrument || {}
        const target = message.reportTarget || {}
        const market = instrument.market || target.market || ''
        const symbol = instrument.canonical_symbol || instrument.symbol || target.symbol || ''
        return `Analysis report: ${[market, symbol].filter(Boolean).join(':') || 'market'}`
      }
      if (message.reportError) return `Analysis failed: ${message.reportError}`
      return String(message.meta || '').trim()
    },
    buildChatContext(target = null) {
      const ctx = target || this.context || {}
      const holding = this.context.holding
      return {
        ...(!target && holding && holding.market === ctx.market && holding.symbol === ctx.symbol ? holding : {}),
        market: ctx.market || this.context.market,
        symbol: ctx.symbol || this.context.symbol,
        timeframe: this.researchTimeframe(ctx.market, ctx.timeframe) || this.context.timeframe,
        ...this.snapshotFor(ctx),
        mobile: true,
        markdown_capabilities: [
          'gfm_tables',
          'chart_json',
          'mermaid_xychart',
          'mermaid_pie',
          'mermaid_flowchart'
        ],
        unsupported_mobile_workflows: ['code_editing', 'backtest']
      }
    },
    async persistLocalMessage(message, intent = '') {
      if (!message) return null
      const content = this.messagePersistContent(message)
      if (!content && !message.report && !message.reportError) return null
      try {
        const res = await aiChatApi.saveLocalMessage({
          session_id: this.sessionId,
          message_id: message.id || null,
          role: message.role || 'assistant',
          content,
          attachments: message.attachments || [],
          actions: message.actions || [],
          report: message.report || null,
          reportTarget: message.reportTarget || null,
          reportError: message.reportError || '',
          reportErrorTone: message.reportErrorTone || '',
          intent: intent || message.meta || 'local_agent',
          ai_usage: messageAiUsage(message),
          context: this.buildChatContext(message.reportTarget)
        })
        const data = res?.data || {}
        if (data.session_id) this.sessionId = data.session_id
        if (data.message_id) message.id = data.message_id
        return data
      } catch (err) {
        return null
      }
    },
    async confirmProfessionalAnalysis() {
      if (this.sending) return
      const target = this.analysisTarget()
      if (!target.symbol) {
        showToast({ message: this.$t('ai_analysis.symbol_placeholder'), type: 'fail' })
        return
      }
      await this.runProfessionalAnalysis(target)
    },
    async runProfessionalAnalysis(targetOverride = null) {
      if (this.sending) return
      const target = { ...this.analysisTarget(), ...(targetOverride || {}) }
      if (!target.symbol) {
        showToast({ message: this.$t('ai_analysis.symbol_placeholder'), type: 'fail' })
        return
      }
      const now = Date.now()
      const userMsg = {
        localId: `u-analysis-${now}`,
        created_at: new Date().toISOString(),
        role: 'user',
        content: this.taskPrompt({ key: 'diagnose' })
      }
      const assistantMsg = {
        localId: `a-analysis-${now}`,
        created_at: new Date().toISOString(),
        role: 'assistant',
        content: '',
        reportLoading: true,
        reportTarget: target
      }
      this.messages.push(userMsg, assistantMsg)
      this.collapseComposer()
      this.sending = true
      this.scrollToBottom()
      try {
        const report = await this.fetchProfessionalAnalysis(target)
        assistantMsg.report = report
        assistantMsg.reportLoading = false
        assistantMsg.reportError = ''
      } catch (err) {
        assistantMsg.reportLoading = false
        assistantMsg.reportError = this.professionalAnalysisError(err)
      } finally {
        await this.persistLocalMessage(userMsg, 'fast_analysis_user')
        await this.persistLocalMessage(assistantMsg, 'fast_analysis_report')
        await this.refreshSessionsSilently()
        this.sending = false
        this.scrollToBottom()
      }
    },
    professionalAnalysisError(error) {
      const message = typeof error === 'string' ? error : error?.localizedMessage || error?.response?.data?.msg || error?.message
      if (message === 'equityResearch.notReady') return this.$t('equityResearch.notReady')
      return message || this.$t('ai_analysis.error_tip')
    },
    async fetchProfessionalAnalysis(target) {
      const submitted = await aiAnalysisApi.analyze({
        prefer_background: true,
        market: target.market,
        symbol: target.symbol,
        exchange_id: target.exchange_id || undefined,
        market_type: target.market_type || undefined,
        instrument_id: target.instrument_id || undefined,
        timeframe: this.researchTimeframe(target.market, target.timeframe) || '1D',
        ...this.snapshotFor(target, true),
        language: this.$i18n?.locale || 'zh-CN',
        model: this.selectedModel || undefined,
        reasoning_choice: this.reasoning || undefined,
        response_contract: 'professional_report_v1'
      })
      const res = await resolveProfessionalTask(submitted, aiAnalysisApi.professionalTask)
      if (res?.code === 0) throw new Error(this.professionalAnalysisError(res.msg))
      const envelope = professionalReportEnvelope(res)
      if (!envelope) throw new Error(this.$t('professional_report.contract_required_desc'))
      return envelope
    },
    async retryProfessionalAnalysis(msg) {
      if (!msg?.reportTarget || this.sending) return
      msg.reportLoading = true
      msg.reportError = ''
      msg.report = null
      this.sending = true
      this.scrollToBottom()
      try {
        msg.report = await this.fetchProfessionalAnalysis(msg.reportTarget)
      } catch (err) {
        msg.reportError = this.professionalAnalysisError(err)
      } finally {
        msg.reportLoading = false
        await this.persistLocalMessage(msg, 'fast_analysis_report')
        await this.refreshSessionsSilently()
        this.sending = false
        this.scrollToBottom()
      }
    },
    openFullReport(report) {
      const envelope = professionalReportEnvelope(report)
      if (!envelope) {
        showToast({ message: this.$t('professional_report.contract_required_desc'), type: 'fail' })
        return
      }
      const instrument = reportInstrument(envelope)
      useAiAnalysisStore().setLastResult(envelope)
      this.$router.push({
        path: '/ai-analysis',
        query: {
          market: instrument.market || this.context.market,
          symbol: instrument.canonical_symbol || instrument.symbol || this.context.symbol,
          timeframe: envelope.report?.evidence_snapshot?.timeframe || this.context.timeframe
        }
      })
    },
    reportEquity(report) {
      return professionalReportArtifact(report)?.evidence_snapshot?.collection?.equity
    },
    actionVisibility(report) {
      return reportActionVisibility(report)
    },
    reportArtifact(report) {
      return professionalReportArtifact(report)
    },
    researchView(report) {
      return reportResearchView(report)
    },
    reportDecisionLabel(report) {
      const d = String(professionalReportArtifact(report)?.decision_profile?.decision || '').toUpperCase()
      if (d.includes('BUY')) return this.$t('ai_analysis.decision_buy')
      if (d.includes('SELL')) return this.$t('ai_analysis.decision_sell')
      return this.$t('ai_analysis.decision_hold')
    },
    reportBias(report) {
      const artifact = professionalReportArtifact(report) || {}
      const profile = artifact.decision_profile || {}
      const explicit = String(profile.market_bias || '').toUpperCase()
      if (['BULLISH', 'BEARISH', 'NEUTRAL'].includes(explicit)) return explicit
      const raw = Number(profile.market_bias_score)
      const technical = Number((artifact.dimensions || []).find((item) => item?.key === 'technical')?.score)
      const score = Number.isFinite(raw) ? raw : Number.isFinite(technical) ? (technical - 50) * 2 : 0
      if (score >= 5) return 'BULLISH'
      if (score <= -5) return 'BEARISH'
      return 'NEUTRAL'
    },
    reportBiasLabel(report) {
      return this.$t(`professional_report.bias_${this.reportBias(report).toLowerCase()}`)
    },
    reportBiasTone(report) {
      return `bias-${this.reportBias(report).toLowerCase()}`
    },
    reportTone(report) {
      const d = String(professionalReportArtifact(report)?.decision_profile?.decision || '').toUpperCase()
      if (d.includes('BUY')) return 'buy'
      if (d.includes('SELL')) return 'sell'
      return 'hold'
    },
    reportConfidence(report) {
      const value = professionalReportArtifact(report)?.decision_profile?.confidence
      return value != null && value !== '' && Number.isFinite(Number(value)) ? `${Math.round(value)}%` : ''
    },
    reportSummary(report) {
      const artifact = professionalReportArtifact(report)
      const lead = artifact?.research_note?.standfirst
      if (typeof lead === 'string' && lead.trim()) return lead.trim()
      return String(artifact?.executive_summary || artifact?.decision_profile?.rationale || '')
        .replace(/\s*\[(?:ev_[a-f0-9]+(?:\s*,\s*)?)+\]/gi, '')
        .trim()
    },
    reportPlanRows(report) {
      const artifact = professionalReportArtifact(report) || {}
      const plan = artifact.risk_plan || {}
      const displayPlan = plan.candidate_setup || plan
      return [
        ['ai_analysis.entry', displayPlan.entry_price],
        ['ai_analysis.stop_loss', displayPlan.stop_loss],
        ['ai_analysis.take_profit', displayPlan.take_profit]
      ].filter(([, value]) => value != null && value !== '' && Number.isFinite(Number(value)))
        .map(([key, value]) => ({
          label: this.$t(key),
          value: this.formatMarketPrice(value, artifact.instrument || {})
        }))
    },
    reportPlanIsCandidate(report) {
      return Boolean(professionalReportArtifact(report)?.risk_plan?.candidate_setup)
    },
    reportHasPlan(report) {
      return reportHasTradingLevels(report)
    },
    reportRiskReward(report) {
      const artifact = professionalReportArtifact(report) || {}
      const plan = artifact.risk_plan?.candidate_setup || artifact.risk_plan || {}
      const value = plan.net_risk_reward ?? plan.gross_risk_reward ?? professionalRiskReward(report)
      if (value === '' || value == null || !Number.isFinite(Number(value))) return '--'
      return Number(value).toFixed(2)
    },
    reportHasRrWarning(report) {
      return reportHasRiskRewardWarning(report)
    },
    reportReferenceId(message) {
      const value = Number(message?.id)
      return Number.isInteger(value) && value > 0 ? value : null
    },
    clearReportReference() {
      if (this.composerTask?.reportPrompt) {
        if (this.composer === this.composerTask.reportPrompt) this.composer = ''
        this.composerTask = null
      }
      this.draftReferencedReportId = null
    },
    checkReportTarget(market, symbol) {
      if (!this.draftReferencedReportId) return
      if ((market && market !== this.context.market) || (symbol && symbol !== this.context.symbol)) {
        this.clearReportReference()
      }
    },
    askAboutReport(message) {
      const reportId = this.reportReferenceId(message)
      if (!reportId) return
      const report = professionalReportArtifact(message?.report) || {}
      const instrument = report.instrument || {}
      const target = message?.reportTarget || {}
      this.clearReportReference()
      if (this.composerTask?.portfolioReviewScope && this.composer === this.composerTask.prompt) this.composer = ''
      this.composerTask = null
      delete this.context.holding
      delete this.context.instrument
      this.context.market = instrument.market || target.market || this.context.market
      this.context.symbol = instrument.canonical_symbol || instrument.symbol || target.symbol || this.context.symbol
      this.context.timeframe = this.researchTimeframe(this.context.market, report.evidence_snapshot?.timeframe || target.timeframe) || this.context.timeframe
      this.draftReferencedReportId = reportId
      if (!this.composer.trim()) {
        const label = [this.context.market, this.context.symbol].filter(Boolean).join(':')
        this.composer = this.$t('research_home.prompts.follow_up', { target: label })
        this.composerTask = { reportPrompt: this.composer }
      }
      this.expandComposer()
    },
    isImageAttachment(att) {
      return typeof att?.data_url === 'string' && att.data_url.startsWith('data:image/')
    },
    previewAttachment(att) {
      if (!this.isImageAttachment(att)) return
      showImagePreview({
        images: [att.data_url],
        closeable: true,
        showIndex: false
      })
    },
    triggerImageUpload() {
      this.$refs.fileInput?.click()
    },
    async onImageSelected(event) {
      const files = Array.from(event.target.files || [])
      const generation = this.sessionLoadToken
      event.target.value = ''
      for (const file of files) {
      if (generation !== this.sessionLoadToken || this.sending) break
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { await this.$refs.documents.addFiles([file]); continue }
      if (file.size > 3 * 1024 * 1024) {
        showToast({ message: this.text.imageTooLarge, type: 'fail' })
        continue
      }
      const reader = new FileReader()
      reader.onload = () => {
        if (generation !== this.sessionLoadToken || this.sending || this.attachments.length >= 4) return
        this.attachments.push({
          name: file.name,
          mime_type: file.type,
          data_url: String(reader.result || '')
        })
        showToast({ message: this.text.imageAdded, type: 'success' })
      }
      reader.readAsDataURL(file)
      }
    },
    removeAttachment(att) {
      this.attachments = this.attachments.filter((item) => item !== att)
    },
    async openHistoryDrawer() {
      this.showHistoryDrawer = true
      this.loadingSessions = true
      try {
        const res = await aiChatApi.getSessions({ limit: 30 })
        this.sessions = res.data || []
      } catch {
        this.sessions = []
      } finally {
        this.loadingSessions = false
      }
    },
    async refreshSessionsSilently() {
      try {
        const res = await aiChatApi.getSessions({ limit: 30 })
        this.sessions = res.data || []
      } catch {
        // History refresh is best effort; the report itself is already visible.
      }
    },
    async loadSession(session) {
      if (this.sending) return
      const token = ++this.sessionLoadToken
      try {
        const res = await aiChatApi.getHistory({ session_id: session.id })
        if (token !== this.sessionLoadToken || this.sending) return
        if (Number(session.id) !== Number(this.sessionId)) {
          const preset = this.composerTask?.portfolioReviewScope && this.composer === this.composerTask.prompt
          const unsent = (!preset && this.composer) || this.attachments.length || this.documents.length || this.draftReferencedReportId
          if (unsent && !window.confirm(this.$t('ai_parity.switchDraft'))) return
          this.$refs.documents?.clear()
          this.attachments = []
          this.composer = ''
          this.composerTask = null
          this.draftReferencedReportId = null
        }
        const context = res.data?.session || session
        const rawMarket = String(context.context_market || session.context_market || '')
        const market = ({CRYPTO:'Crypto',USSTOCK:'USStock',ASTOCK:'AStock',HKSTOCK:'HKStock',FOREX:'Forex',FUTURES:'Futures'})[rawMarket.toUpperCase()] || rawMarket
        const symbol = context.context_symbol || session.context_symbol || ''
        if (this.draftReferencedReportId && (market !== this.context.market || symbol !== this.context.symbol)) this.clearReportReference()
        this.context = {
          market, symbol,
          timeframe: this.researchTimeframe(market, context.context_timeframe || session.context_timeframe)
        }
        this.contextQuote = { price: null, changePercent: null }
        this.refreshContextQuote()
        this.sessionId = session.id
        this.composerExpanded = false
        this.messages = (res.data?.messages || []).map((msg) => ({
          id: msg.id,
          feedback: msg.feedback || '',
          request_status: msg.request_status || '',
          intent: msg.intent || '',
          created_at: msg.created_at || msg.createdAt,
          ai_usage: msg.ai_usage || null,
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: (msg.report || msg.reportError) ? '' : (msg.content || ''),
          attachments: msg.attachments || [],
          actions: this.filterMobileActions(msg.actions || []),
          meta: msg.intent || '',
          report: msg.report || null,
          reportTarget: msg.reportTarget || null,
          reportError: msg.reportError ? this.professionalAnalysisError(msg.reportError) : '',
          reportErrorTone: msg.reportErrorTone || '',
          referencedReportId: msg.referenced_report_id || msg.referencedReportId || null
        }))
        this.sessionMemory = res.data?.session?.summary
          ? { summary: res.data.session.summary, recent_requests: [], version: res.data.session.summary_version || 0 }
          : { summary: {}, recent_requests: [], version: 0 }
        this.contextUsage = null
        await this.loadSessionMemory()
        if (token !== this.sessionLoadToken) return
        this.showHistoryDrawer = false
        this.scrollToBottom()
      } catch (err) {
        if (token !== this.sessionLoadToken) return
        showToast({ message: err?.message || this.text.generateFailed, type: 'fail' })
      }
    },
    async deleteSession(session) {
      if (!session?.id || this.deletingSessionId) return
      try {
        await showConfirmDialog({
          title: this.text.deleteSession,
          message: this.text.deleteSessionConfirm,
          confirmButtonText: this.text.deleteSession,
          confirmButtonColor: '#ef4444'
        })
      } catch {
        return
      }
      this.deletingSessionId = session.id
      try {
        await aiChatApi.deleteSession(session.id)
        this.sessions = this.sessions.filter((item) => Number(item.id) !== Number(session.id))
        if (Number(this.sessionId) === Number(session.id)) {
          this.sessionId = null
          this.messages = []
          this.sessionMemory = { summary: {}, recent_requests: [], version: 0 }
          this.contextUsage = null
          this.clearReportReference()
        }
        showToast({ message: this.text.deleteSessionSuccess, type: 'success' })
      } catch (err) {
        showToast({ message: err?.message || this.text.generateFailed, type: 'fail' })
      } finally {
        this.deletingSessionId = null
      }
    },
    onSymbolPicked(item) {
      this.checkReportTarget(item.market || 'Crypto', item.symbol)
      if (this.composerTask?.portfolioReviewScope) this.composerTask = null
      delete this.context.holding
      this.selectTimeframe(item.market || 'Crypto', item.timeframe)
      this.context.market = item.market || 'Crypto'
      this.context.symbol = item.symbol || this.context.symbol
      this.context.instrument = this.context.market === 'Crypto'
        ? { exchange_id: item.exchange_id, market_type: item.market_type, instrument_id: item.instrument_id }
        : null
      this.showSymbolPicker = false
      this.refreshContextQuote()
    },
    async loadSessionMemory() {
      if (!this.sessionId) {
        this.sessionMemory = { summary: {}, recent_requests: [], version: 0 }
        return
      }
      const token = this.sessionLoadToken
      try {
        const res = await aiChatApi.getSessionMemory(this.sessionId)
        if (token !== this.sessionLoadToken) return
        this.sessionMemory = res?.data || { summary: {}, recent_requests: [], version: 0 }
        this.contextUsage = this.sessionMemory?.recent_requests?.[0] || this.contextUsage
      } catch (_) {
        if (token !== this.sessionLoadToken) return
        this.sessionMemory = { summary: {}, recent_requests: [], version: 0 }
      }
    },
    async loadUserMemory() {
      try {
        const res = await aiChatApi.getUserMemory()
        this.userMemories = (res?.data || []).map((item) => ({ ...item }))
      } catch (_) {
        this.userMemories = []
      }
    },
    async openMemoryPanel() {
      this.memoryVisible = true
      this.loadingMemory = true
      try {
        await Promise.all([this.loadSessionMemory(), this.loadUserMemory()])
      } finally {
        this.loadingMemory = false
      }
    },
    async clearCurrentSessionMemory() {
      if (!this.sessionId) return
      try {
        await aiChatApi.clearSessionMemory(this.sessionId)
        this.sessionMemory = { summary: {}, recent_requests: [], version: Number(this.sessionMemory?.version || 0) + 1 }
        this.contextUsage = null
        showToast({ message: this.text.memoryCleared, type: 'success' })
      } catch (err) {
        showToast({ message: err?.message || this.text.generateFailed, type: 'fail' })
      }
    },
    async saveMemory(item) {
      if (!item?.id || !String(item.title || '').trim() || !String(item.content || '').trim()) return
      try {
        await aiChatApi.updateUserMemory(item.id, {
          title: String(item.title).trim(),
          content: String(item.content).trim(),
          category: item.category || 'preference'
        })
        showToast({ message: this.text.memorySaved, type: 'success' })
      } catch (err) {
        showToast({ message: err?.message || this.text.generateFailed, type: 'fail' })
      }
    },
    async removeMemory(item) {
      if (!item?.id) return
      try {
        await showConfirmDialog({
          title: this.text.deleteMemory,
          message: item.title || item.content,
          confirmButtonText: this.text.deleteMemory,
          cancelButtonText: this.text.cancel,
          confirmButtonColor: '#ef4444'
        })
      } catch (_) {
        return
      }
      try {
        await aiChatApi.deleteUserMemory(item.id)
        this.userMemories = this.userMemories.filter((memory) => Number(memory.id) !== Number(item.id))
        showToast({ message: this.text.memoryDeleted, type: 'success' })
      } catch (err) {
        showToast({ message: err?.message || this.text.generateFailed, type: 'fail' })
      }
    },
    scrollToBottom() {
      this.$nextTick(() => {
        const el = this.$refs.messageList
        if (!el) return
        const last = el.lastElementChild
        if (last?.classList.contains('report-row')) {
          el.scrollTop += last.getBoundingClientRect().top - el.getBoundingClientRect().top
        } else {
          el.scrollTop = el.scrollHeight
        }
      })
    },
    formatTime(val) {
      if (!val) return ''
      const d = typeof val === 'number' ? new Date(val > 1e12 ? val : val * 1000) : new Date(val)
      if (Number.isNaN(d.getTime())) return ''
      return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
    }
  }
}
</script>

<style scoped>
.ai-copilot-page {
  min-height: 100%;
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: calc(12px + var(--safe-area-top, 0px)) var(--page-gutter) calc(10px + var(--safe-area-bottom, 0px));
  color: var(--text);
  background: var(--bg);
}

.copilot-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.top-copy {
  min-width: 0;
  flex: 1;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  color: var(--accent-gold);
  font-size: 11px;
  font-weight: 800;
}

.ask-card,
.recommend-sheet {
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-card);
}

.ask-card {
  position: relative;
  flex-shrink: 0;
  z-index: 5;
  padding: 8px 9px 9px;
  border-radius: 16px;
  margin-top: 0;
  margin-bottom: 0;
  background: color-mix(in srgb, var(--bg-elevated) 94%, transparent);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

.context-chip {
  max-width: 100%;
  min-width: 0;
  flex: 1 1 100%;
  height: 31px;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 10px;
  margin: 0;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text);
  line-height: 1;
}

.composer-top-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 40px 6px 0;
}

.context-chip strong {
  min-width: 0;
  font-size: 13px;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.context-chip span {
  color: var(--text-3);
  font-size: 11px;
}

.memory-action {
  position: relative;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
}

.memory-action em {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
}

.report-reference-chip {
  min-width: 52px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding-left: 7px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--accent) 34%, var(--border));
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 9%, transparent);
  font-size: 11px;
  font-weight: 500;
}

.report-reference-chip span {
  min-width: 0;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

.report-reference-chip button {
  flex: none;
  width: 32px;
  height: 34px;
  border: 0;
  color: inherit;
  background: transparent;
}

.ask-card textarea {
  width: 100%;
  min-height: 42px;
  max-height: 92px;
  resize: none;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text);
  font-size: 14px;
  line-height: 1.45;
}

.ask-card textarea::placeholder {
  color: var(--text-3);
}

.session-row em {
  font-style: normal;
  color: var(--text-3);
  font-size: 11px;
}

.chat-panel {
  flex: 1 1 0;
  min-height: 0;
  max-height: none;
  overflow: hidden;
  border-radius: 0;
  margin-bottom: 6px;
}

.welcome-card {
  height: 100%;
  min-height: auto;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  padding: 0;
  text-align: left;
}

.welcome-card > .van-icon {
  display: none;
}

.welcome-title-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 10px;
}

.welcome-title-row span {
  color: var(--text);
  font-size: 15px;
  font-weight: 900;
}

.welcome-title-row em {
  max-width: 300px;
  color: var(--text-3);
  font-size: 12px;
  font-style: normal;
  line-height: 1.45;
}

.welcome-card p {
  display: none;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.55;
}

.starter-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}

.starter-grid button {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px;
  border-radius: 11px;
  border: 1px solid var(--border);
  color: var(--text-2);
  background: var(--surface-raised);
  text-align: left;
}

.starter-grid button:active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.starter-icon {
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 9px;
  color: var(--accent);
  background: var(--accent-soft);
  font-size: 17px;
}

.starter-grid button > span:last-child {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.starter-grid strong {
  color: var(--text);
  font-size: 12px;
}

.starter-grid em {
  overflow: hidden;
  color: var(--text-3);
  font-size: 10px;
  font-style: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.message-list {
  height: 100%;
  min-height: 0;
  max-height: none;
  overflow-y: auto;
  padding: 10px 0 16px;
  scroll-padding-bottom: 16px;
}

.message-row {
  display: flex;
  width: 100%;
  margin-bottom: 12px;
}

.message-row.user {
  justify-content: flex-end;
}

.bubble-wrap {
  min-width: 0;
  max-width: 100%;
}

.message-row.assistant .bubble-wrap {
  width: 100%;
}

.message-row.user .bubble-wrap {
  width: fit-content;
  max-width: 94%;
}

.bubble {
  padding: 11px 12px;
  border-radius: 15px;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
}

.bubble.report-bubble {
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
}

.message-row.user .bubble {
  background: var(--accent);
  color: var(--on-accent);
  border-color: transparent;
}

.bubble p {
  margin: 0;
}

.markdown-body {
  color: inherit;
  font-size: 13px;
  line-height: 1.72;
}

.reply-issue {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  margin-top: 6px;
}

.reply-issue button {
  background: transparent;
  color: inherit;
  font: inherit;
  border: 0;
  cursor: pointer;
  max-width: 100%;
  min-height: 40px;
}

.reply-issue button {
  text-decoration: underline;
}

.answer-rating {
  display: inline-flex;
  align-items: center;
}

.answer-rating button {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 6px;
  color: var(--text-2);
  font-size: 18px;
  cursor: pointer;
}

.answer-rating .thumb-down { transform: rotate(180deg); }
.answer-rating button[aria-pressed="true"] { color: var(--accent-ink); }
.answer-rating button:active { background: var(--accent-soft); }
.answer-rating button:disabled { opacity: .6; }

.stream-warning {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border: 1px solid rgba(251, 191, 36, 0.28);
  border-radius: 10px;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.08);
  font-size: 12px;
  line-height: 1.45;
}

.markdown-body :deep(p) {
  margin: 0 0 10px;
}

.markdown-body :deep(p:last-child) {
  margin-bottom: 0;
}

.markdown-body :deep(strong) {
  color: var(--text);
  font-weight: 900;
}

.message-row.user .markdown-body :deep(strong) {
  color: inherit;
}

.markdown-body :deep(h3),
.markdown-body :deep(h4),
.markdown-body :deep(h5) {
  margin: 12px 0 7px;
  color: var(--text);
  font-size: 14px;
  font-weight: 900;
}

.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  margin: 6px 0 10px;
  padding-left: 18px;
}

.markdown-body :deep(li) {
  margin: 4px 0;
}

.markdown-body :deep(blockquote) {
  margin: 8px 0 10px;
  padding: 8px 10px;
  border-left: 3px solid var(--accent);
  border-radius: 10px;
  color: var(--text-2);
  background: var(--surface-deep);
}

.markdown-body :deep(code) {
  padding: 1px 5px;
  border-radius: 6px;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.12);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.markdown-body :deep(a) {
  color: var(--accent);
  font-weight: 800;
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, var(--accent) 38%, transparent);
  text-underline-offset: 3px;
}

.markdown-body :deep(hr) {
  height: 1px;
  margin: 13px 0;
  border: 0;
  background: var(--border);
}

.markdown-body :deep(.md-table-wrap) {
  width: 100%;
  margin: 10px 0 12px;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
}

.markdown-body :deep(.md-table) {
  width: max-content;
  min-width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  color: var(--text);
  font-size: 12px;
  line-height: 1.5;
}

.markdown-body :deep(.md-table th),
.markdown-body :deep(.md-table td) {
  min-width: 112px;
  max-width: 220px;
  padding: 9px 10px;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  vertical-align: top;
  white-space: normal;
  overflow-wrap: anywhere;
}

.markdown-body :deep(.md-table th) {
  color: var(--text);
  background: var(--surface-deep);
  font-weight: 900;
  white-space: nowrap;
}

.markdown-body :deep(.md-table tr:last-child td) {
  border-bottom: 0;
}

.markdown-body :deep(.md-table th:last-child),
.markdown-body :deep(.md-table td:last-child) {
  border-right: 0;
}

.markdown-body :deep(.md-align-center) {
  text-align: center;
}

.markdown-body :deep(.md-align-right) {
  text-align: right;
}

.code-block {
  overflow: hidden;
  margin: 10px 0;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #0b1020;
}

.code-head {
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  color: #94a3b8;
  background: rgba(148, 163, 184, 0.12);
  font-size: 11px;
  font-weight: 800;
}

.code-head button,
.bubble-tools button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  color: var(--text-2);
  background: transparent;
  font-size: 11px;
  font-weight: 800;
}

.code-block pre {
  margin: 0;
  padding: 12px;
  overflow-x: auto;
}

.code-block code {
  color: #dbeafe;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre;
}

.bubble-tools {
  display: flex;
  justify-content: flex-end;
  margin-top: 5px;
}

.attachment-preview {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 10px;
}

.attachment-card {
  width: min(210px, 100%);
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
}

.attachment-card img,
.attachment-fallback {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  overflow: hidden;
  background: rgba(0, 0, 0, 0.12);
}

.attachment-card img {
  display: block;
  object-fit: cover;
}

.attachment-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
}

.attachment-card em {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-style: normal;
  line-height: 1.35;
  opacity: 0.82;
  word-break: break-all;
}

.action-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px solid var(--border);
}

.action-strip button {
  min-height: 30px;
  padding: 0 9px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: transparent;
  color: var(--text-2);
  font-size: 10px;
  font-weight: 600;
}

.market-observation {
  flex-basis: 100%;
  overflow-wrap: anywhere;
  font-size: 12px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.agent-usage {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}

.agent-usage-title,
.agent-usage-chip {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 1;
  white-space: nowrap;
}

.agent-usage-title {
  gap: 5px;
  color: var(--text-3);
  font-weight: 700;
}

.agent-usage-chip {
  max-width: min(190px, 70vw);
  padding: 0 9px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  color: var(--text-1);
  text-overflow: ellipsis;
}

.agent-usage-chip--tool {
  border-color: rgba(56, 189, 248, 0.28);
  background: rgba(56, 189, 248, 0.08);
}

.pending-attachments {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  margin: 2px 0 8px;
}

.pending-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border-radius: 999px;
  color: var(--text-2);
  background: var(--surface-raised);
  border: 1px solid var(--border);
  font-size: 12px;
}

.composer-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
}

.left-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.icon-action,
.send-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  border-radius: 50%;
  font-weight: 900;
  font-size: 13px;
}

.icon-action {
  width: 36px;
  height: 36px;
  border: 1px solid color-mix(in srgb, var(--tool-color) 34%, var(--border));
  color: var(--tool-color);
  background: var(--surface-raised);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tool-color) 10%, transparent);
  font-size: 16px;
}

.icon-action.image {
  --tool-color: #38bdf8;
}

.send-action {
  min-width: 72px;
  width: auto;
  height: 44px;
  padding: 0 20px;
  border-radius: 13px;
  color: var(--on-accent);
  border: 0;
  background: linear-gradient(135deg, #f2b632 0%, #ff6b35 58%, #e34848 100%);
  box-shadow: 0 8px 18px rgba(255, 107, 53, 0.2);
  font-size: 14px;
  letter-spacing: 0.04em;
}

.send-action:disabled {
  opacity: 0.55;
}

.history-popup :deep(.van-popup),
.memory-popup :deep(.van-popup),
.recommend-popup :deep(.van-popup) {
  background: var(--bg-elevated);
}

.memory-sheet {
  max-height: 78vh;
  overflow-y: auto;
  border-radius: 20px 20px 0 0;
  background: var(--bg-elevated);
  color: var(--text);
}

.memory-section {
  padding: 14px 16px;
  border-bottom: 1px solid var(--hairline);
}

.memory-section:last-child {
  border-bottom: 0;
}

.memory-section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.memory-section-head > div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.memory-section-head strong {
  color: var(--text);
  font-size: 14px;
}

.memory-section-head small {
  color: var(--text-3);
  font-size: 11px;
  line-height: 1.45;
}

.memory-section-head > button,
.long-term-memory-item button {
  min-height: 30px;
  padding: 0 11px;
  border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--border));
  border-radius: 9px;
  color: var(--accent);
  background: var(--accent-soft);
  font-size: 11px;
  font-weight: 900;
}

.memory-summary-grid,
.context-usage-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.memory-summary-grid > div,
.context-usage-grid > div {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-raised);
}

.memory-summary-grid span,
.context-usage-grid span {
  display: block;
  margin-bottom: 4px;
  color: var(--text-3);
  font-size: 10px;
}

.memory-summary-grid strong,
.context-usage-grid strong {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.memory-constraints {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.memory-constraints span {
  padding: 5px 8px;
  border-radius: 999px;
  color: var(--text-2);
  background: var(--surface-raised);
  font-size: 10px;
}

.context-usage-grid {
  margin-top: 8px;
}

.memory-empty {
  padding: 18px 12px;
  border: 1px dashed var(--border);
  border-radius: 12px;
  color: var(--text-3);
  background: var(--surface-raised);
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
}

.long-term-memory-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.long-term-memory-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px;
  border: 1px solid var(--border);
  border-radius: 13px;
  background: var(--surface-raised);
}

.long-term-memory-item input,
.long-term-memory-item textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 9px;
  outline: none;
  color: var(--text);
  background: var(--bg-elevated);
  font: inherit;
  font-size: 12px;
}

.long-term-memory-item textarea {
  min-height: 64px;
  resize: vertical;
  line-height: 1.5;
}

.long-term-memory-item > div {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.long-term-memory-item button.danger {
  border-color: rgba(251, 113, 133, 0.3);
  color: #fb7185;
  background: rgba(251, 113, 133, 0.09);
}

.drawer-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-elevated);
  color: var(--text);
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(14px + var(--safe-area-top, 0px)) 16px 14px;
  border-bottom: 1px solid var(--hairline);
  font-weight: 900;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.drawer-loading,
.drawer-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 10px;
  color: var(--text-3);
}

.session-row {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 12px;
  margin-bottom: 8px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text);
  text-align: left;
}

.session-row.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.session-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
}

.session-main strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-main em {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-meta {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.session-meta small {
  color: var(--text-3);
  font-size: 11px;
}

.session-delete-btn {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 50%;
  color: var(--text-3);
  background: transparent;
  font-size: 15px;
}

.session-delete-btn:active {
  color: #fb7185;
  border-color: color-mix(in srgb, #fb7185 35%, transparent);
  background: rgba(251, 113, 133, 0.1);
}

.session-delete-btn:disabled {
  opacity: 0.7;
}

.recommend-sheet {
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  border-radius: 20px 20px 0 0;
  overflow: hidden;
}

.recommend-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--hairline);
}

.recommend-head div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recommend-head span {
  color: var(--accent);
  font-size: 12px;
  font-weight: 900;
}

.recommend-head strong {
  color: var(--text);
  font-size: 18px;
  line-height: 1.3;
}

.recommend-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px;
}

.recommend-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 12px;
}

.recommend-badges span {
  padding: 5px 9px;
  border-radius: 999px;
  color: var(--accent);
  background: var(--accent-soft);
  font-size: 11px;
  font-weight: 900;
}

.recommend-reason {
  margin: 0 0 12px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
}

.param-block {
  padding: 12px;
  border-radius: 14px;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  margin-bottom: 12px;
}

.param-block h3 {
  margin: 0 0 10px;
  color: var(--text);
  font-size: 14px;
}

.param-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.param-grid div {
  min-width: 0;
  padding: 9px;
  border-radius: 10px;
  background: var(--bg-elevated);
}

.param-grid em {
  display: block;
  color: var(--text-3);
  font-size: 10px;
  font-style: normal;
  word-break: break-all;
}

.param-grid strong {
  display: block;
  margin-top: 3px;
  color: var(--text);
  font-size: 12px;
  word-break: break-all;
}

.recommend-actions {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 10px;
  padding: 12px 16px calc(12px + var(--safe-area-bottom, 0px));
  border-top: 1px solid var(--hairline);
}
</style>

<style scoped>
.context-chip {
  width: 100%;
  min-height: 62px;
  height: auto;
  flex: 0 0 auto;
  justify-content: space-between;
  margin-bottom: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--v2-surface, var(--bg-elevated));
  box-shadow: none;
  text-align: left;
}

.context-identity,
.context-quote {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.context-identity {
  flex: 1;
}

.context-identity small {
  color: var(--text-3);
  font-size: 10px;
}

.context-chip .context-identity strong {
  font-size: 18px;
}

.context-identity em,
.context-quote em {
  color: var(--text-3);
  font-size: 10px;
  font-style: normal;
}

.context-quote {
  flex: 0 0 auto;
  justify-items: end;
}

.context-quote strong {
  font-size: 16px;
}

.context-quote .up {
  color: var(--v2-green, #11a77b);
}

.context-quote .down {
  color: var(--v2-red, #f04449);
}

.welcome-title-row small {
  color: var(--accent);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.welcome-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 144px;
  align-items: center;
  gap: 16px;
  min-height: 116px;
  margin-bottom: 12px;
}

.welcome-intro .welcome-title-row {
  min-width: 0;
  margin-bottom: 0;
}

@media (max-width: 480px) {
  .welcome-intro {
    grid-template-columns: minmax(0, 1fr) 88px;
    gap: 12px;
  }

}

.report-feature-card {
  width: 100%;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) 20px;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--border));
  border-radius: 12px;
  color: var(--text);
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 15%, var(--bg-elevated)), var(--bg-elevated));
  text-align: left;
}

.report-feature-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: var(--text-on-accent, #111);
  background: var(--accent);
  font-size: 21px;
}

.report-feature-card > span:nth-child(2) {
  display: grid;
  gap: 3px;
}

.report-feature-card strong {
  font-size: 14px;
}

.report-feature-card em {
  color: var(--text-2);
  font-size: 10px;
  font-style: normal;
  line-height: 1.45;
}

.report-actions {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}


@media (max-width: 340px) {
  .report-feature-card { grid-template-columns: 36px minmax(0, 1fr) 16px; padding: 10px; }
  .report-feature-icon { width: 36px; height: 36px; }
}
</style>

<style scoped src="./professional-report-card.css"></style>
