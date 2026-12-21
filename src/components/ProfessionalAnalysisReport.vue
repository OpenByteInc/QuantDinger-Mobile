<template>
  <section class="professional-report">
    <div v-if="!report" class="contract-warning">
      <van-icon name="warning-o" />
      <strong>{{ $t('professional_report.contract_required') }}</strong>
      <p>{{ $t('professional_report.contract_required_desc') }}</p>
      <van-button v-if="showRegenerate" size="small" type="primary" @click="$emit('regenerate')">
        {{ $t('professional_report.regenerate') }}
      </van-button>
    </div>

    <template v-else>
      <ReportPublication :report="report" :summary="summary" />
      <div v-if="hasValue(currentPrice) || hasValue(priceChange)" class="market-snapshot">
        <div v-if="hasValue(currentPrice)">
          <span>{{ $t(equityEvidence?.price?.basis === 'daily_close' ? 'professional_report.metric_part.close' : 'professional_report.metric_part.price') }}</span>
          <strong>{{ money(currentPrice) }}</strong>
        </div>
        <div v-if="hasValue(priceChange)">
          <span>{{ $t('professional_report.price_change') }}</span>
          <strong :class="changeTone">{{ signedPercent(priceChange) }}</strong>
        </div>
        <div v-if="equityEvidence?.last_session || safeDataAsOf">
          <span>{{ $t('professional_report.data_as_of') }}</span>
          <strong>{{ equityEvidence?.last_session || String(safeDataAsOf).slice(0, 10) }}</strong>
        </div>
      </div>
      <ReportCloseChart :report="report" :format="formatPrice" />
      <div v-if="financials" class="market-snapshot statement-snapshot">
        <div>
          <span>{{ $t(financials.periodKey) }} · {{ financials.period.currency }}</span>
          <strong><bdi>{{ financials.period.period_end }}</bdi></strong>
        </div>
        <div v-for="row in financials.figures" :key="row.label">
          <span>{{ $t('equityResearch.' + row.label) }}</span>
          <strong><bdi>{{ row.value.toLocaleString($i18n.locale, { notation: 'compact', maximumFractionDigits: 2 }) }}</bdi></strong>
          <span v-if="row.change != null">{{ $t('equityResearch.yoy') }} <bdi>{{ signedPercent(row.change) }}</bdi></span>
        </div>
      </div>
      <ReportResearchView v-if="researchView" :view="researchView" :compact="hasNote" />

      <div v-if="visibility.action && quality.directional_conclusion_allowed === false" class="quality-gate">
        <van-icon name="warning-o" />
        <div>
          <strong>{{ $t('professional_report.direction_blocked') }}</strong>
          <p>{{ $t('professional_report.direction_blocked_desc') }}</p>
        </div>
      </div>

      <article v-if="hasNote" class="note" v-bind="prose">
        <section v-for="(section, index) in note.sections" :key="index">
          <h2 v-if="section.title"><span>{{ String(index + 1).padStart(2, '0') }}</span><span><ReportText :text="section.title" /></span></h2>
          <p v-for="(paragraph, i) in section.paragraphs" :key="i"><ReportText :text="paragraph" /></p>
          <div v-if="section.citations.length" class="citations" dir="ltr" :lang="$i18n.locale">
            <span>{{ $t('professional_report.publication.sources') }}</span>
            <template v-for="citation in section.citations" :key="citation.id">
              <a v-if="citation.url" :href="citation.url" target="_blank" rel="noopener noreferrer" :aria-label="citationTitle(citation)">[{{ citation.number }}]</a>
              <button v-else type="button" :aria-label="citationTitle(citation)" @click="focusSource(citation)">[{{ citation.number }}]</button>
            </template>
          </div>
        </section>
      </article>

      <article v-else-if="dimensions.length" class="report-card">
        <h3><van-icon name="chart-trending-o" />{{ $t('professional_report.dimensions') }}</h3>
        <div class="dimension-list">
          <section v-for="item in dimensions" :key="item.key" class="dimension-item">
            <div class="item-head">
              <strong>{{ labelFor(item.key, 'dimension') }}</strong>
              <span
                v-if="item.status !== 'available' || item.score_kind === 'evidence_coverage' || hasValue(item.score)"
                :class="item.status === 'available' && !['capability_coverage', 'evidence_coverage'].includes(item.score_kind) ? scoreTone(item.score) : 'score-neutral'"
              >
                <template v-if="item.status === 'partial'">{{ $t('professional_report.partial') }}</template>
                <template v-else-if="item.status !== 'available'">{{ $t('professional_report.insufficient') }}</template>
                <template v-else-if="item.score_kind === 'capability_coverage'">{{ $t('professional_report.capability_coverage', { value: formatNumber(item.score, 0) }) }}</template>
                <template v-else-if="item.score_kind === 'evidence_coverage'">{{ $t('professional_report.events.available') }}</template>
                <template v-else>{{ formatNumber(item.score, 0) }}</template>
              </span>
            </div>
            <p v-if="dimensionNarrative(item)" v-bind="prose"><ReportText :text="dimensionNarrative(item)" /></p>
            <div v-if="item.news_status" class="event-status">
              <span>{{ $t('professional_report.events.news') }} · {{ eventStatus(item.news_status) }}</span>
              <span>{{ $t('professional_report.events.positioning') }} · {{ eventStatus(item.sentiment_status) }}</span>
            </div>
            <ul v-if="item.events?.length" class="event-list">
              <li v-for="event in item.events" :key="event.evidence_id">
                <a v-if="safeUrl(event.url)" :href="safeUrl(event.url)" target="_blank" rel="noopener noreferrer">{{ event.title }}</a>
                <span v-else>{{ event.title }}</span>
                <small>{{ event.source }} · {{ event.published_at ? formatTime(event.published_at) : $t('professional_report.events.date_unknown') }} · {{ $t('professional_report.events.' + (event.evidence_depth || 'headline')) }}</small>
              </li>
            </ul>
            <div v-if="item.missing_data?.length" class="tag-list compact">
              <span v-for="missing in item.missing_data" :key="missing" class="data-tag">{{ labelFor(missing, 'capability') }}</span>
            </div>
          </section>
        </div>
      </article>

      <section v-if="optionMarket" class="report-card option-market">
        <h3>{{ $t(optionMarket.positioningOnly ? 'equityResearch.optionActivity' : 'equityResearch.optionTitle') }}</h3>
        <div v-if="optionMarket.move" class="option-range">
          <strong dir="ltr">{{ optionMarket.move }}</strong>
          <bdi v-if="optionMarket.low" dir="ltr">{{ optionMarket.low }} – {{ optionMarket.high }} {{ optionMarket.currency }}</bdi>
        </div>
        <div class="option-basis">
          <span>{{ $t('equityResearch.optionExpiry') }} <bdi dir="ltr">{{ optionMarket.expiry }}</bdi></span>
          <span>{{ $t('equityResearch.optionSpot') }} <bdi dir="ltr">{{ optionMarket.spot }} {{ optionMarket.currency }}</bdi></span>
        </div>
        <dl class="option-metrics">
          <div v-for="row in optionMarket.rows" :key="row.key">
            <dt>{{ $t('equityResearch.' + row.key, { days: optionMarket.days }) }}</dt>
            <dd><bdi dir="ltr">{{ row.value }}</bdi></dd>
          </div>
        </dl>
        <small>{{ $t(optionMarket.positioningOnly ? 'equityResearch.optionActivityNote' : 'equityResearch.optionNote') }}
          <span v-if="optionMarket.delay">{{ $t('equityResearch.optionDelay', { hours: optionMarket.delay }) }}</span>
        </small>
        <small v-if="optionMarket.source || optionMarket.asOf" class="option-basis">
          <a v-if="optionMarket.source && safeUrl(optionMarket.url)" :href="safeUrl(optionMarket.url)" target="_blank" rel="noopener noreferrer">{{ optionMarket.source }}</a>
          <span v-else-if="optionMarket.source">{{ optionMarket.source }}</span>
          <time v-if="optionMarket.asOf" :datetime="optionMarket.timestamp">{{ optionMarket.asOf }}</time>
        </small>
      </section>

      <article v-if="scenarios.length && !hasNote" class="report-card">
        <h3><van-icon name="cluster-o" />{{ $t('professional_report.scenarios') }}</h3>
        <div class="scenario-list">
          <section v-for="scenario in scenarios" :key="scenario.case" :class="['scenario-item', `scenario-${scenario.case}`]">
            <div class="item-head">
              <strong>{{ labelFor(scenario.case, 'scenario') }}</strong>
              <span v-if="hasValue(scenario.probability)">{{ formatRatio(scenario.probability) }}</span>
            </div>
            <p v-if="!repeatedCase(scenario)" v-bind="prose"><ReportText :text="scenarioText(scenario)" /></p>
            <div class="scenario-levels">
              <span v-if="hasValue(scenario.target_price)">{{ $t('professional_report.target') }}: {{ money(scenario.target_price) }}</span>
              <span v-if="scenario.invalidation != null && !repeatedCase(scenario)">{{ $t('professional_report.invalidation') }}: {{ invalidationText(scenario.invalidation) }}</span>
            </div>
          </section>
        </div>
      </article>

      <section v-if="visibility.action && decision.decision" :class="['execution', decisionTone]">
        <div class="decision-panel">
          <div class="decision-outcome">
            <small>{{ $t('professional_report.trade_action') }}</small>
            <strong>{{ decisionLabel }}</strong>
            <span v-if="!researchView" class="bias-label">{{ $t('professional_report.view.technical_bias') }} · {{ marketBiasLabel }}</span>
          </div>
          <div v-if="visibility.confidence && hasValue(decision.confidence)" class="decision-confidence">
            <small>{{ $t('professional_report.view.strength') }}</small>
            <strong>{{ formatNumber(decision.confidence, 0) }}%</strong>
            <small>{{ $t('professional_report.model_strength') }}</small>
          </div>
        </div>
      </section>

      <article v-if="visibility.action && riskPlan && (hasTradingLevels || riskWarnings.length || hasRiskParameters)" class="report-card">
        <h3><van-icon name="shield-o" />{{ $t(isCandidateSetup ? 'professional_report.candidate_setup' : 'professional_report.risk_plan') }}</h3>
        <div v-if="isCandidateSetup" class="candidate-notice">
          <van-icon name="info-o" />
          <span>{{ $t('professional_report.candidate_setup_desc') }}</span>
        </div>
        <p v-if="!hasTradingLevels" class="plan-unavailable"><van-icon name="info-o" />{{ $t('professional_report.plan_unavailable') }}</p>
        <div class="risk-grid">
          <template v-if="hasTradingLevels">
            <div v-if="hasValue(displayRiskPlan.entry_price)"><span>{{ $t('ai_analysis.entry') }}</span><strong>{{ money(displayRiskPlan.entry_price) }}</strong></div>
            <div v-if="hasValue(displayRiskPlan.stop_loss)"><span>{{ $t('ai_analysis.stop_loss') }}</span><strong>{{ money(displayRiskPlan.stop_loss) }}</strong></div>
            <div v-if="hasValue(displayRiskPlan.take_profit)"><span>{{ $t('ai_analysis.take_profit') }}</span><strong>{{ money(displayRiskPlan.take_profit) }}</strong></div>
            <div v-if="hasValue(displayRiskPlan.gross_risk_reward)"><span>{{ $t('professional_report.gross_rr') }}</span><strong>{{ riskReward(displayRiskPlan.gross_risk_reward) }}</strong></div>
            <div v-if="hasValue(displayRiskPlan.net_risk_reward)" :class="{ danger: hasLowRiskReward }"><span>{{ $t('professional_report.net_rr') }}</span><strong>{{ riskReward(displayRiskPlan.net_risk_reward) }}</strong></div>
          </template>
          <div v-if="hasValue(riskPlan.recommended_position_pct)"><span>{{ $t('professional_report.position_cap') }}</span><strong>{{ percent(riskPlan.recommended_position_pct) }}</strong></div>
          <div v-if="hasValue(riskPlan.risk_budget_pct)"><span>{{ $t('professional_report.risk_budget') }}</span><strong>{{ percent(riskPlan.risk_budget_pct) }}</strong></div>
          <div v-if="hasValue(riskPlan.estimated_roundtrip_cost_bps)"><span>{{ $t('professional_report.cost') }}</span><strong>{{ bps(riskPlan.estimated_roundtrip_cost_bps) }}</strong></div>
        </div>
        <div v-if="riskWarnings.length" class="tag-list risk-warnings">
          <span v-for="warning in riskWarnings" :key="warning" class="data-tag warning">{{ labelFor(warning, 'warning') }}</span>
        </div>
      </article>

      <section v-if="note?.sources.length" class="sources">
        <h3>{{ $t('professional_report.publication.sources') }}</h3>
        <ol ref="sources">
          <li v-for="source in note.sources" :key="source.id" tabindex="-1">
            <span>[{{ source.number }}]</span>
            <div>
              <a v-if="source.url" dir="auto" :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }}</a>
              <span v-else dir="auto">{{ source.title }}</span>
              <small v-if="source.credit">{{ source.credit }}</small>
            </div>
          </li>
        </ol>
      </section>

      <details class="appendix">
        <summary>{{ $t('professional_report.publication.appendix') }}</summary>
        <div class="quality-meta">
          <span v-if="safeDataAsOf">{{ $t('professional_report.data_as_of') }} · {{ formatTime(safeDataAsOf) }}</span>
          <span v-if="report.data_tier">{{ tierLabel }}</span>
          <span v-if="report.evidence_snapshot?.timeframe">{{ report.evidence_snapshot.timeframe }}</span>
        </div>
        <EquityEvidence v-if="equityEvidence" :evidence="equityEvidence" />
        <article v-if="Object.keys(quality).length" class="report-card">
          <h3>{{ $t('professional_report.data_quality') }}</h3>
          <div class="quality-grid">
            <div v-if="qualityPercent != null"><span>{{ $t('professional_report.data_quality') }}</span><strong>{{ qualityPercent }}%</strong></div>
            <div v-if="hasValue(quality.coverage_ratio)"><span>{{ $t('professional_report.coverage') }}</span><strong>{{ formatRatio(quality.coverage_ratio) }}</strong></div>
            <div v-if="hasValue(quality.freshness_ratio)"><span>{{ $t('professional_report.freshness') }}</span><strong>{{ formatRatio(quality.freshness_ratio) }}</strong></div>
            <div v-if="hasValue(quality.conflict_ratio)"><span>{{ $t('professional_report.conflict') }}</span><strong>{{ formatRatio(quality.conflict_ratio) }}</strong></div>
            <div v-if="quality.max_conclusion_strength"><span>{{ $t('professional_report.conclusion_strength') }}</span><strong>{{ strengthLabel(quality.max_conclusion_strength) }}</strong></div>
          </div>
          <p class="quality-scope">{{ $t('professional_report.quality_scope_note') }}</p>
        </article>

        <article v-if="auditWarnings.length" class="report-card audit-card">
          <h3><van-icon name="warning-o" />{{ $t('professional_report.audit_warnings') }}</h3>
          <div class="tag-list risk-warnings">
            <span v-for="warning in auditWarnings" :key="warning" class="data-tag warning">{{ warningLabel(warning) }}</span>
          </div>
        </article>

        <article v-if="missingItems.length" class="report-card">
          <h3><van-icon name="warning-o" />{{ $t('professional_report.missing_data') }}</h3>
          <div class="tag-list">
            <span v-for="item in missingItems" :key="item" class="data-tag warning">{{ labelFor(item, 'capability') }}</span>
          </div>
        </article>

        <van-collapse v-if="hasResearchBrief || hasResearchIntelligence" v-model="activeResearch" class="research-collapse">
          <van-collapse-item v-if="hasResearchBrief" :title="$t('broker_mobile.researchBrief')" name="brief">
            <section v-if="researchBrief.core_thesis" class="brief-block">
              <strong>{{ $t('broker_mobile.coreThesis') }}</strong>
              <ReportSummary :text="researchNarrative(researchBrief.core_thesis)" />
              <details v-if="researchEvidence(researchBrief.core_thesis).length" class="evidence-refs">
                <summary>{{ $t('professional_report.evidence_count', { count: researchEvidence(researchBrief.core_thesis).length }) }}</summary>
                <small>{{ researchEvidence(researchBrief.core_thesis).join(', ') }}</small>
              </details>
            </section>
            <section v-if="researchBrief.variant_view" class="brief-block">
              <strong>{{ $t('broker_mobile.variantView') }}</strong>
              <p>{{ researchNarrative(researchBrief.variant_view) }}</p>
              <details v-if="researchEvidence(researchBrief.variant_view).length" class="evidence-refs">
                <summary>{{ $t('professional_report.evidence_count', { count: researchEvidence(researchBrief.variant_view).length }) }}</summary>
                <small>{{ researchEvidence(researchBrief.variant_view).join(', ') }}</small>
              </details>
            </section>
            <section v-if="monitoringItems.length" class="brief-block">
              <strong>{{ $t('broker_mobile.monitoringChecklist') }}</strong>
              <ul class="monitoring-list">
                <li v-for="(item, index) in monitoringItems" :key="`${item.kind || 'watch'}-${item.case || index}-${index}`">
                  <span>{{ item.kind === 'scenario' ? scenarioText({ ...item, trigger: item.text }) : researchNarrative(item) }}</span>
                  <small v-if="item.invalidation != null">
                    {{ $t('professional_report.invalidation') }}: {{ invalidationText(item.invalidation) }}
                  </small>
                </li>
              </ul>
            </section>
          </van-collapse-item>

          <van-collapse-item v-if="hasResearchIntelligence" :title="$t('broker_mobile.researchIntelligence')" name="intelligence">
            <div class="research-summary">
              <div v-if="researchIntelligence.workflow_id">
                <span>{{ $t('broker_mobile.workflow') }}</span>
                <strong>{{ labelFor(researchIntelligence.workflow_id, 'capability') }}</strong>
              </div>
              <div v-if="researchIntelligence.readiness_posture">
                <span>{{ $t('broker_mobile.readiness') }}</span>
                <strong>{{ labelFor(researchIntelligence.readiness_posture, 'capability') }}</strong>
              </div>
              <div v-for="item in researchPerformanceRows" :key="item.key">
                <span>{{ labelFor(item.key, 'capability') }}</span>
                <strong>{{ item.value }}</strong>
              </div>
            </div>
            <div v-if="researchCapabilities.length" class="tag-list compact research-capabilities">
              <span v-for="item in researchCapabilities" :key="item" class="data-tag">
                {{ labelFor(item, 'capability') }}
              </span>
            </div>
          </van-collapse-item>
        </van-collapse>

        <article v-if="claims.length" class="report-card">
          <h3><van-icon name="link-o" />{{ $t('professional_report.claims') }}</h3>
          <section v-for="(claim, index) in claims" :key="claim.claim_id || index" class="claim-item">
            <span :class="['claim-kind', claim.kind]">{{ labelFor(claim.kind, 'claim') }}</span>
            <p>{{ cleanText(claim.text) }}</p>
            <details v-if="claim.evidence_refs?.length" class="evidence-refs">
              <summary>{{ $t('professional_report.evidence_count', { count: claim.evidence_refs.length }) }}</summary>
              <small>{{ claim.evidence_refs.join(', ') }}</small>
            </details>
          </section>
        </article>

        <van-collapse v-if="evidence.length" v-model="activeEvidence" class="evidence-collapse">
          <van-collapse-item :title="$t('professional_report.evidence')" name="evidence">
            <section v-for="item in evidence" :key="item.evidence_id" class="evidence-item">
              <div class="item-head">
                <strong>{{ labelFor(item.metric, 'capability') }}</strong>
                <span :title="evidenceExactValue(item)">{{ evidenceValue(item) }}</span>
              </div>
              <small>{{ providerLabel(item.source) }} · {{ formatTime(item.as_of) }}</small>
              <a v-if="safeUrl(item.source_url)" :href="safeUrl(item.source_url)" target="_blank" rel="noopener noreferrer">
                {{ $t('professional_report.open_source') }}
              </a>
            </section>
          </van-collapse-item>
        </van-collapse>
        <div class="quality-meta">
          <span>{{ report.schema_version }}</span>
          <span>{{ report.report_id }}</span>
          <span v-if="runtime.analysis_time_ms">{{ $t('ai_analysis.analysis_time') }} · {{ runtime.analysis_time_ms }}ms</span>
        </div>
      </details>
      <footer class="report-footer">{{ $t('ai_chat.sharedReportDisclaimer') }}</footer>
    </template>
  </section>
</template>

<script>
import { optionSnapshot } from '@/utils/optionSnapshot.mjs'
import { blsRows, hiborRows, latestFinancials } from '@/utils/equityEvidence.mjs'
import EquityEvidence from '@/components/EquityEvidence.vue'
import ReportPublication from '@/components/ReportPublication.vue'
import ReportCloseChart from '@/components/ReportCloseChart.vue'
import ReportSummary from '@/components/ReportSummary.vue'
import ReportText from '@/components/ReportText.vue'
import ReportResearchView from '@/components/ReportResearchView.vue'
import {
  evidenceProviderTokens,
  formatEvidenceObservation,
  formatReportPrice,
  professionalReportArtifact,
  reportActionVisibility,
  reportChangePercent,
  reportCurrentPrice,
  reportProseAttrs,
  reportResearchNote,
  reportSourceUrl,
  reportResearchView,
  reportHasRiskRewardWarning,
  reportHasTradingLevels
} from '@/utils/professionalReport'

export default {
  name: 'ProfessionalAnalysisReport',
  components: { ReportPublication, ReportCloseChart, EquityEvidence, ReportSummary, ReportText, ReportResearchView },
  emits: ['regenerate'],
  props: {
    value: { type: Object, default: null },
    showRegenerate: { type: Boolean, default: true }
  },
  data() {
    return { activeEvidence: [], activeResearch: ['brief'] }
  },
  computed: {
    report() { return professionalReportArtifact(this.value) },
    prose() { return reportProseAttrs(this.report?.language) },
    note() { return reportResearchNote(this.report) },
    hasNote() { return Boolean(this.note?.sections.length || this.note?.standfirst) },
    visibility() { return reportActionVisibility(this.report) },
    summary() {
      const lead = this.note?.standfirst || this.report?.executive_summary || this.decision.rationale
      if (lead === this.note?.sections[0]?.paragraphs[0]) return ''
      return this.note?.standfirst || this.cleanText(lead)
    },
    equityEvidence() { return this.report?.evidence_snapshot?.collection?.equity },
    financials() { return latestFinancials(this.equityEvidence) },
    optionMarket() { return optionSnapshot(this.report, this.$i18n.locale, this.formatPrice) },
    runtime() { return this.value?.runtime || {} },
    instrument() { return this.report?.instrument || {} },
    decision() { return this.report?.decision_profile || {} },
    researchView() { return reportResearchView(this.report) },
    quality() { return this.report?.data_quality || {} },
    researchIntelligence() { return this.report?.research_intelligence || {} },
    researchBrief() { return this.researchIntelligence.research_brief || {} },
    monitoringItems() {
      const catalysts = Array.isArray(this.researchBrief.catalysts)
        ? this.researchBrief.catalysts.map((item) => ({ ...item, kind: 'catalyst' }))
        : []
      const watchItems = Array.isArray(this.researchBrief.watch_items) ? this.researchBrief.watch_items : []
      return [...catalysts, ...watchItems.filter(item => item.kind !== 'scenario' || !this.repeatedCase(item))]
    },
    hasResearchBrief() {
      return Boolean(this.researchBrief.core_thesis || this.researchBrief.variant_view || this.monitoringItems.length)
    },
    hasResearchIntelligence() {
      return Boolean(
        this.researchIntelligence.workflow_id ||
        this.researchIntelligence.readiness_posture ||
        this.researchCapabilities.length ||
        this.researchPerformanceRows.length
      )
    },
    researchCapabilities() {
      return Array.isArray(this.researchIntelligence.available_capabilities)
        ? this.researchIntelligence.available_capabilities
        : []
    },
    researchPerformanceRows() {
      return Object.entries(this.researchIntelligence.performance || {}).map(([key, value]) => ({
        key,
        value: key.endsWith('_pct') ? this.percent(value) : this.formatNumber(value, 0)
      }))
    },
    dimensions() { return Array.isArray(this.report?.dimensions) ? this.report.dimensions : [] },
    scenarios() { return Array.isArray(this.report?.scenarios) ? this.report.scenarios : [] },
    claims() { return Array.isArray(this.report?.claims) ? this.report.claims : [] },
    riskPlan() { return this.report?.risk_plan || null },
    displayRiskPlan() { return this.riskPlan?.candidate_setup || this.riskPlan || {} },
    hasTradingLevels() { return reportHasTradingLevels(this.report) },
    hasRiskParameters() {
      return ['recommended_position_pct', 'risk_budget_pct', 'estimated_roundtrip_cost_bps'].some(key => this.hasValue(this.riskPlan?.[key]))
    },
    isCandidateSetup() { return Boolean(this.riskPlan?.candidate_setup) },
    riskWarnings() {
      return [...new Set([
        ...(Array.isArray(this.riskPlan?.warnings) ? this.riskPlan.warnings : []),
        ...(Array.isArray(this.riskPlan?.candidate_setup?.warnings) ? this.riskPlan.candidate_setup.warnings : [])
      ])]
    },
    auditWarnings() {
      return [...new Set([
        ...(this.quality.warnings || []),
        ...(this.decision.quality_gate_reasons || []),
        ...(this.report?.warnings || [])
      ])]
    },
    hasLowRiskReward() {
      if (!this.isCandidateSetup) return reportHasRiskRewardWarning(this.report)
      const ratio = Number(this.displayRiskPlan.net_risk_reward ?? this.displayRiskPlan.gross_risk_reward)
      const warnings = this.displayRiskPlan.warnings || []
      return warnings.includes('candidate_net_risk_reward_below_one') || (Number.isFinite(ratio) && ratio < 1)
    },
    currentPrice() { return reportCurrentPrice(this.report) },
    priceChange() { return reportChangePercent(this.report) },
    changeTone() {
      const value = Number(this.priceChange)
      if (!Number.isFinite(value) || value === 0) return ''
      return value > 0 ? 'score-good' : 'score-weak'
    },
    evidence() {
      const rows = this.report?.evidence_snapshot?.observations
      if (!Array.isArray(rows)) return []
      const referenced = new Set(this.claims.flatMap((claim) => claim.evidence_refs || []))
      return [...rows]
        .sort((a, b) => Number(referenced.has(b.evidence_id)) - Number(referenced.has(a.evidence_id)))
        .slice(0, 40)
    },
    missingItems() {
      return [...new Set([
        ...(this.quality.missing_metrics || []),
        ...(this.report?.market_features?.missing_capabilities || []),
        ...(this.researchIntelligence.missing_required_capabilities || []),
        ...(this.researchIntelligence.missing_optional_capabilities || [])
      ])]
    },
    qualityPercent() {
      if (this.hasValue(this.quality.overall_score)) return Math.max(0, Math.min(100, Math.round(this.quality.overall_score)))
      return this.hasValue(this.quality.quality_score) ? Math.max(0, Math.min(100, Math.round(this.quality.quality_score * 100))) : null
    },
    safeDataAsOf() {
      const asOf = new Date(this.report?.as_of).getTime()
      const generated = new Date(this.report?.generated_at).getTime()
      return Number.isFinite(asOf) && Number.isFinite(generated) && asOf > generated
        ? this.report.generated_at
        : this.report?.as_of
    },
    marketBias() {
      const explicit = String(this.decision.market_bias || '').toUpperCase()
      if (['BULLISH', 'BEARISH', 'NEUTRAL'].includes(explicit)) return explicit
      const raw = Number(this.decision.market_bias_score)
      const technical = Number(this.dimensions.find((item) => item.key === 'technical')?.score)
      const score = Number.isFinite(raw) ? raw : Number.isFinite(technical) ? (technical - 50) * 2 : 0
      if (score >= 5) return 'BULLISH'
      if (score <= -5) return 'BEARISH'
      return 'NEUTRAL'
    },
    marketBiasLabel() { return this.$t(`professional_report.bias_${this.marketBias.toLowerCase()}`) },
    decisionTone() { return `bias-${this.marketBias.toLowerCase()}` },
    decisionLabel() {
      const key = `ai_analysis.decision_${String(this.decision.decision || 'HOLD').toLowerCase()}`
      return this.$t(key)
    },
    tierLabel() {
      return this.$t(this.report?.data_tier === 'professional' ? 'professional_report.professional_tier' : 'professional_report.community_tier')
    },
    quoteCurrency() { return this.instrument.quote_currency || this.equityEvidence?.currency || '' }
  },
  methods: {
    hasValue(value) {
      return (typeof value === 'number' || (typeof value === 'string' && !!value.trim())) && Number.isFinite(Number(value))
    },
    citationTitle(citation) {
      return [this.$t('professional_report.publication.cited', { number: citation.number }), citation.title, citation.credit].filter(Boolean).join(' · ')
    },
    focusSource(citation) {
      const item = this.$refs.sources?.children[citation.number - 1]
      item?.focus({ preventScroll: true })
      item?.scrollIntoView({ block: 'center' })
    },
    formatNumber(value, digits = 2) {
      if (value == null || value === '') return '--'
      const number = Number(value)
      return Number.isFinite(number) ? number.toFixed(digits) : '--'
    },
    formatRatio(value) {
      const number = Number(value)
      return Number.isFinite(number) ? `${Math.round(number * 100)}%` : '--'
    },
    formatTime(value) {
      if (!value) return '--'
      if (/^\d{4}-\d\d-\d\d$/.test(value)) return value
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      const options = { timeZone: this.instrument?.timezone || 'UTC', timeZoneName: 'short' }
      try {
        return date.toLocaleString(this.$i18n.locale, options)
      } catch {
        return date.toLocaleString(this.$i18n.locale, { ...options, timeZone: 'UTC' })
      }
    },
    formatPrice(value) {
      return formatReportPrice(value, this.instrument, this.$i18n.locale)
    },
    money(value) {
      const formatted = this.formatPrice(value)
      return formatted === '--' ? '--' : [formatted, this.quoteCurrency].filter(Boolean).join(' ')
    },
    percent(value) {
      return value == null || value === '' ? '--' : `${this.formatNumber(value, 2)}%`
    },
    signedPercent(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '--'
      return `${number > 0 ? '+' : ''}${number.toFixed(2)}%`
    },
    bps(value) {
      return value == null || value === '' ? '--' : `${this.formatNumber(value, 0)} ${this.$t('professional_report.unit.bps')}`
    },
    riskReward(value) {
      return value == null || value === '' ? '--' : `1 : ${this.formatNumber(value, 2)}`
    },
    strengthLabel(value) { return this.labelFor(value || 'none', 'strength') },
    warningLabel(value) {
      const raw = String(value || '')
      if (raw.startsWith('confidence_capped:')) {
        return `${this.$t('professional_report.warning.confidence_capped')}: ${this.strengthLabel(raw.split(':')[1])}`
      }
      if (/^claim_\d+_/.test(raw)) return this.$t('professional_report.warning.claim_validation_failed')
      return this.labelFor(raw, 'warning')
    },
    labelFor(value, group) {
      const raw = String(value || '').trim()
      if (!raw) return '--'
      const normalized = this.normalizeToken(raw.replace(/^missing[._\s-]+/i, ''))
      const aliases = { crypto_funding_rate: 'funding_rate', crypto_open_interest: 'open_interest' }
      const key = `professional_report.${group}.${aliases[normalized] || normalized}`
      const translated = this.$t(key)
      if (translated !== key) return translated
      if (group === 'capability') {
        return raw.replace(/^missing[._\s-]+/i, '').split('.').filter(Boolean).map((part) => this.metricPartLabel(part)).join(' · ')
      }
      return raw.replace(/[._]/g, ' ')
    },
    normalizeToken(value) {
      return String(value || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
    },
    metricPartLabel(value) {
      const raw = String(value || '').trim()
      if (!raw) return '--'
      const key = `professional_report.metric_part.${this.normalizeToken(raw)}`
      const translated = this.$t(key)
      if (translated !== key) return translated
      if (/^(?:ma|ema|sma|rsi|macd|s|r)\d+$/i.test(raw)) return raw.toUpperCase()
      return raw.replace(/_/g, ' ')
    },
    scoreTone(score) {
      const number = Number(score)
      if (number >= 70) return 'score-good'
      if (number >= 50) return 'score-neutral'
      return 'score-weak'
    },
    eventStatus(status) {
      const key = ['available', 'headline_only', 'fetch_failed', 'checked_empty'].includes(status) ? status : 'not_checked'
      return this.$t('professional_report.events.' + key)
    },
    dimensionNarrative(item) {
      const text = this.cleanText(item.narrative).trim()
      if (item.key !== 'macro' && text) return text
      if (item.key === 'crypto_market_structure') {
        const { volume_state: volume, bias, crowding } = item.narrative_code || {}
        return [
          ['expanding', 'shrinking', 'stable'].includes(volume) && this.$t(`professional_report.crypto.${volume}`),
          ['bullish', 'bearish', 'neutral'].includes(bias) && this.$t(`professional_report.bias_${bias}`),
          ['high', 'medium', 'low'].includes(crowding) && this.$t('professional_report.crypto.crowding') + ' ' + this.strengthLabel(crowding)
        ].filter(Boolean).join(' · ')
      }
      if (item.key === 'futures_curve_positioning') {
        const refs = new Set(item.evidence_refs || [])
        const facts = []
        for (const row of this.report?.evidence_snapshot?.observations || []) {
          if (!refs.has(row.evidence_id)) continue
          const value = row.value
          const date = String(row.as_of || '').slice(0, 10)
          if (row.metric === 'futures.curve' && Number.isFinite(value?.front_to_next_spread_pct)) {
            facts.push([date, this.$t('professional_report.front_spread'), this.signedPercent(value.front_to_next_spread_pct)].filter(Boolean).join(' '))
          }
          if (row.metric === 'futures.positioning' && value?.participant_group === 'money_manager' && Number.isInteger(value.net_contracts)) {
            facts.push([date, this.$t('professional_report.managed_net'), value.net_contracts.toLocaleString(this.$i18n.locale)].filter(Boolean).join(' '))
          }
        }
        return facts.join(' · ')
      }
      if (item.key !== 'macro' || (item.narrative_code?.use_report_text === true && text)) return text
      const saved = Array.isArray(item.narrative_code?.facts) ? item.narrative_code.facts : []
      const facts = hiborRows(this.equityEvidence, saved).map(rate => {
        const value = rate.value.toLocaleString(this.$i18n.locale, { maximumFractionDigits: 6 })
        return ['HKMA', rate.period, 'HIBOR', rate.label, value + '%'].filter(Boolean).join(' ')
      })
      for (const entry of blsRows(this.equityEvidence, saved)) {
        const label = entry.series === 'CES0000000001' ? this.$t('equityResearch.payroll') : 'CPI-U'
        const preliminary = entry.footnotes?.some?.(note => note?.code === 'P')
        const value = Number(entry.value).toLocaleString(this.$i18n.locale, { maximumFractionDigits: 3 })
        facts.push(['BLS', entry.period, label, value, preliminary ? this.$t('equityResearch.preliminary') : ''].filter(Boolean).join(' '))
      }
      return facts.length ? facts.join(' · ') : text
    },
    cleanText(value) {
      return String(value || '')
        .replace(/\s*\[(?:ev_[a-f0-9]+(?:\s*,\s*)?)+\]/gi, '')
        .replace(/\bstrong_downtrend\b/gi, this.enumLabel('strong_downtrend'))
        .replace(/\bstrong_uptrend\b/gi, this.enumLabel('strong_uptrend'))
        .replace(/\bbearish_alignment\b/gi, this.enumLabel('bearish_alignment'))
        .replace(/\bbullish_alignment\b/gi, this.enumLabel('bullish_alignment'))
        .replace(/\bbearish\b/gi, this.enumLabel('bearish'))
        .replace(/\bbullish\b/gi, this.enumLabel('bullish'))
        .replace(/\bGreed\b/g, this.enumLabel('greed'))
        .replace(/â€”|â€“/g, '—')
        .replace(/ï¿½|�/g, '')
    },
    repeatedCase(item) {
      const entry = this.researchView?.cases.find(row => row.key === `${item.case}_case`)
      return entry && entry.trigger === (item.trigger || item.text) && entry.invalidation === (item.invalidation ?? '')
    },
    scenarioText(scenario) {
      const direct = scenario?.trigger || (Array.isArray(scenario?.triggers) ? scenario.triggers.join('; ') : '') || scenario?.thesis
      const normalized = String(direct || '').trim().toLowerCase()
      const generatedDefaults = {
        'price and evidence confirm the upside thesis.': 'bull',
        'current evidence remains mixed or follows the central path.': 'base',
        'downside catalyst or technical breakdown is confirmed.': 'bear',
        '价格走势与支持证据共同确认乐观情景。': 'bull',
        '当前证据仍然分化，维持基准路径。': 'base',
        '下行催化因素出现，或技术形态确认破位。': 'bear'
      }
      if (generatedDefaults[normalized]) return this.$t(`professional_report.scenario_trigger.${generatedDefaults[normalized]}`)
      if (direct) return this.cleanText(direct)
      return this.$t(`professional_report.scenario_trigger.${scenario?.case || 'base'}`)
    },
    invalidationText(value) {
      return typeof value === 'number' ? this.money(value) : this.cleanText(value)
    },
    researchNarrative(value) {
      const text = value && typeof value === 'object' ? value.text : value
      return this.cleanText(text) || '--'
    },
    researchEvidence(value) {
      return Array.isArray(value?.evidence_refs) ? value.evidence_refs : []
    },
    evidenceValue(item) {
      const rawValue = item?.value
      if (rawValue && typeof rawValue === 'object') return this.structuredEvidenceValue(rawValue, item)
      const formatted = formatEvidenceObservation(item, this.evidenceFormatOptions())
      return formatted?.display || this.scalarEvidenceValue(rawValue)
    },
    evidenceExactValue(item) {
      const formatted = formatEvidenceObservation(item, this.evidenceFormatOptions())
      return formatted?.compacted ? formatted.exact : ''
    },
    evidenceFormatOptions() {
      return {
        locale: this.$i18n?.locale,
        shareLabel: this.$t('professional_report.unit.share'),
        countLabel: this.$t('professional_report.unit.count'),
        bpsLabel: this.$t('professional_report.unit.bps')
      }
    },
    providerLabel(value) {
      const tokens = evidenceProviderTokens(value)
      if (!tokens.length) return '--'
      const aliases = { yfinance_statements: 'Yahoo Finance statements', yfinance: 'Yahoo Finance', finnhub: 'Finnhub' }
      return tokens.map(token => aliases[token] || token.replace(/_/g, ' ')).join(' + ')
    },
    enumLabel(value) {
      const key = `professional_report.evidence_value.${this.normalizeToken(value)}`
      const translated = this.$t(key)
      return translated === key ? String(value || '--') : translated
    },
    scalarEvidenceValue(value) {
      if (value === null || value === undefined || value === '') return '--'
      if (typeof value === 'boolean') return this.enumLabel(value ? 'true' : 'false')
      if (typeof value !== 'string') return String(value)
      return this.enumLabel(value)
    },
    structuredEvidenceValue(value, parentItem = {}) {
      return Object.entries(value || {})
        .filter(([, fieldValue]) => fieldValue !== null && fieldValue !== undefined && fieldValue !== '')
        .map(([field, fieldValue]) => `${this.metricPartLabel(field)} ${this.evidenceValue({
          ...parentItem,
          metric: `${parentItem.metric || ''}.${field}`,
          value: fieldValue
        })}`)
        .join(' · ') || '--'
    },
    safeUrl(value) { return reportSourceUrl(value) }
  }
}
</script>

<style scoped src="./professional-analysis-report.css"></style>
