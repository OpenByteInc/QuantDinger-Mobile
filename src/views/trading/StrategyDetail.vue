<template>
  <div class="page running-detail-page">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="$t('live_detail.title')" left-arrow @click-left="$router.back()">
      <template #right><button type="button" class="nav-action" :aria-label="$t('live_detail.refresh')" :disabled="loading" @click="load"><van-icon name="replay" /></button></template>
    </van-nav-bar>
    <van-loading v-if="loading && !strategy" class="loading" vertical>{{ $t('common.loading') }}</van-loading>
    <template v-else-if="strategy">
      <section class="hero-card">
        <div class="hero-title-row"><div class="hero-copy"><h1>{{ strategy.strategy_name || strategy.name }}</h1><div class="hero-tags"><span>{{ strategySymbol }}</span><span :class="['status-pill', statusTone]">{{ statusText }}</span><span class="mode-pill">{{ executionModeText }}</span><span v-if="exchangeName" class="exchange-pill">{{ exchangeName }}</span></div></div></div>
        <div class="hero-time"><span>{{ $t('live_detail.startedAt') }} · {{ time(runtimeHealth.started_at || strategy.started_at || strategy.created_at) || '-' }}</span><span>{{ $t('live_detail.heartbeat') }} · {{ time(lastActivity) || '-' }}</span></div>
        <div class="runtime-strip"><div><span>{{ $t('live_detail.runtimeHealth') }}</span><strong :class="healthTone">{{ healthText }}</strong></div><div><span>{{ $t('live_detail.latency') }}</span><strong>{{ runtimeLatency }} ms</strong></div><div><span>{{ pendingLabel }}</span><strong>{{ pendingCount }}</strong></div></div>
        <div class="control-bar">
          <van-button v-if="isStopping" disabled loading :loading-text="$t('trading.stopping')" />
          <template v-else-if="isRunning"><van-button plain :loading="actionLoading" @click="confirmStop(false)">{{ $t('live_detail.pauseOnly') }}</van-button><van-button plain type="danger" :loading="actionLoading" @click="confirmStop(true)">{{ $t('live_detail.stopAndClose') }}</van-button></template>
          <template v-else><van-button v-if="hasRetainedLivePosition" plain type="danger" :loading="actionLoading" @click="confirmCloseRetained">{{ $t('live_detail.closeRetainedPosition') }}</van-button><van-button v-if="hasRetainedVirtualPosition" plain type="danger" :loading="actionLoading" @click="confirmStop(true)">{{ $t('live_detail.settleVirtual') }}</van-button><van-button type="primary" :loading="actionLoading" :disabled="!exposureReady" @click="start">{{ $t('live_detail.start') }}</van-button><van-button plain @click="edit">{{ $t('live_detail.edit') }}</van-button><van-button plain type="danger" :disabled="hasOpenExposure || !exposureReady" @click="remove">{{ $t('live_detail.delete') }}</van-button></template>
        </div>
      </section>

      <button v-if="runtimeErrorText" type="button" class="risk-card" @click="activeTab = 'logs'"><van-icon name="warning-o" /><span><strong>{{ $t('trading.strategy_run_error') }}</strong><small>{{ runtimeErrorText }}</small></span><van-icon name="arrow" /></button>
      <button v-else-if="hasOwnershipDrift" type="button" class="risk-card" @click="openOwnershipRepair"><van-icon name="warning-o" /><span><strong>{{ $t('trading.position_ownership_drift_title') }}</strong><small>{{ $t('trading.position_ownership_drift_desc') }}</small></span><van-icon name="arrow" /></button>
      <button v-else-if="hasUnmanagedPosition" type="button" class="risk-card" @click="activeTab = 'overview'"><van-icon name="warning-o" /><span><strong>{{ $t('trading.stopped_with_positions', { count: positions.length }) }}</strong><small>{{ $t('trading.stopped_with_positions_desc') }}</small></span><van-icon name="arrow" /></button>

      <section class="metric-section"><header><h2>{{ $t('live_detail.financialOverview') }}</h2><span>{{ financialContext }}</span></header><div class="metric-grid">
        <article><span>{{ $t('live_detail.strategyCapital') }}</span><strong>{{ money(performanceSummary.capital) }}</strong><small>{{ financialSuffix }}</small></article>
        <article class="primary-metric"><span>{{ $t('live_detail.currentEquity') }}</span><strong>{{ money(performanceSummary.latestEquity) }}</strong><small>{{ financialSuffix }}</small></article>
        <article><span>{{ $t('live_detail.cumulativeNetPnl') }}</span><strong :class="pnlClass(performanceSummary.netPnl)">{{ signedMoney(performanceSummary.netPnl) }}</strong><small>{{ financialSuffix }}</small></article>
        <article><span>{{ $t('live_detail.currentExposure') }}</span><strong>{{ money(performanceSummary.grossExposure) }}</strong><small>{{ financialSuffix }}</small></article>
        <article><span>{{ $t('live_detail.leverage') }}</span><strong>{{ leverage }}×</strong><small>{{ marketTypeText }}</small></article>
      </div></section>

      <section class="metric-section"><header><h2>{{ $t('live_detail.performanceOverview') }}</h2><span>{{ $t('live_detail.realtimeData') }}</span></header><div class="metric-grid">
        <article><span>{{ $t('live_detail.todayPnl') }}</span><strong :class="pnlClass(todayPnl)">{{ signedMoney(todayPnl) }}</strong></article>
        <article><span>{{ $t('live_detail.totalReturn') }}</span><strong :class="pnlClass(performanceSummary.totalReturnPct)">{{ signedPercent(performanceSummary.totalReturnPct) }}</strong></article>
        <article><span>{{ $t('live_detail.maxDrawdown') }}</span><strong class="warning-value">{{ percent(Math.abs(performanceSummary.maxDrawdownPct)) }}</strong></article>
        <article>
          <span>{{ $t('live_detail.winRate') }}</span>
          <strong>{{ performanceSummary.completedTrades > 0 ? percent(performanceSummary.winRate) : '—' }}</strong>
          <small v-if="performanceSummary.completedTrades > 0">{{ $t('live_detail.winRateSample', { wins: performanceSummary.wins, total: performanceSummary.completedTrades }) }}</small>
        </article>
        <article><span>{{ $t('live_detail.completedTrades') }}</span><strong>{{ performanceSummary.completedTrades ?? '—' }}</strong></article>
      </div></section>

      <van-button v-if="detailFailed || runtimeCheckFailed" class="partial-failure" block plain @click="load">{{ $t('audit.loadFailed') }}</van-button>

      <van-tabs ref="detailTabs" v-model:active="activeTab" sticky :offset-top="46" swipe-threshold="4" @change="revealTabStart">
        <van-tab v-if="isGridStrategy" :title="$t(isLiveStrategy ? 'live_detail.tabGridOrders' : 'live_detail.tabVirtualOrders')" name="grid-orders">
          <section class="tab-panel grid-orders-panel">
            <div class="section-title-row"><div><h3>{{ $t(isLiveStrategy ? 'live_detail.tabGridOrders' : 'live_detail.tabVirtualOrders') }}</h3><p>{{ $t(isLiveStrategy ? 'trading.grid_orders_hint' : 'gridAudit.virtualHint') }}</p></div><van-button size="small" plain :loading="gridOrdersLoading" @click="loadGridOrders(true)">{{ $t(isLiveStrategy ? 'trading.grid_orders_sync' : 'live_detail.refresh') }}</van-button></div>
            <p v-if="gridOrdersFailed" class="inline-warning" role="status">{{ $t('gridAudit.loadFailed') }}</p>
            <p v-else-if="gridOrderSummary.sync_pending" class="grid-audit-info" role="status">{{ $t('gridAudit.queued') }}</p>
            <p v-else-if="isLiveStrategy && gridOrderSummary.sync_ok === false" class="inline-warning" role="status">{{ gridAuditWarning }}</p>
            <div class="mini-kpis"><div><span>{{ $t('gridAudit.total') }}</span><strong>{{ gridOrderSummary.total ?? gridOrders.length }}</strong></div><template v-if="isLiveStrategy"><div><span>{{ $t('trading.grid_orders_verified') }}</span><strong>{{ gridOrderSummary.verified_exchange_orders || 0 }}</strong></div><div :class="{ loss: Number(gridOrderSummary.unverified_orders || 0) > 0 }"><span>{{ $t('trading.grid_orders_unverified') }}</span><strong>{{ gridOrderSummary.unverified_orders || 0 }}</strong></div></template></div>
            <p v-if="isLiveStrategy" class="grid-audit-time">{{ $t('gridAudit.lastChecked') }} · {{ time(gridOrderSummary.last_reconciled_at) || '—' }}</p>
            <div v-if="gridOrders.length" class="record-list">
              <article v-for="order in gridOrders" :key="order.id" class="record-card">
                <div class="record-head"><strong>#{{ order.cell_index }} · {{ order.purpose_label || order.purpose }}</strong></div>
                <dl>
                  <div><dt>{{ $t('gridAudit.localStatus') }}</dt><dd>{{ gridStatusLabel(order.status) }}</dd></div>
                  <div v-if="isLiveStrategy"><dt>{{ $t('gridAudit.exchangeStatus') }}</dt><dd>{{ gridStatusLabel(order.exchange_status) }}</dd></div>
                  <div><dt>{{ $t('trading.grid_orders_side') }}</dt><dd>{{ order.side }}</dd></div><div><dt>{{ $t('trading.grid_orders_price') }}</dt><dd>{{ number(order.price) }}</dd></div>
                  <div><dt>{{ $t('trading.grid_orders_quantity') }}</dt><dd>{{ number(order.quantity) }}</dd></div>
                  <div><dt>{{ $t(isLiveStrategy ? 'gridAudit.exchangeFilled' : 'gridAudit.virtualFilled') }}</dt><dd>{{ number(isLiveStrategy ? order.exchange_filled_quantity : order.filled_quantity) }}</dd></div>
                  <div class="grid-order-id"><dt>{{ $t(isLiveStrategy ? 'live_detail.executionId' : 'gridAudit.virtualId') }}</dt><dd class="mono">{{ order.exchange_order_id || '-' }}</dd></div>
                </dl>
                <p v-if="isLiveStrategy && order.reconciliation_pending" class="inline-warning">{{ $t('gridAudit.reconciliationPending') }}</p>
                <time>{{ time(order.updated_at) }}</time>
              </article>
            </div>
            <van-loading v-else-if="gridOrdersLoading" class="section-loading" vertical>{{ $t('common.loading') }}</van-loading>
            <van-empty v-else-if="!gridOrdersFailed" :description="$t(isLiveStrategy ? 'trading.grid_orders_empty' : 'gridAudit.virtualEmpty')" />
          </section>
        </van-tab>

        <van-tab :title="$t('live_detail.tabOverview')" name="overview">
          <section class="tab-panel stacked-panels">
            <article class="content-card"><div class="section-title-row compact"><h3>{{ $t('live_detail.currentPositions') }}</h3><span>{{ $t('live_detail.positionCount', { count: positions.length }) }}</span></div>
              <button v-if="isLiveStrategy" type="button" :class="['ownership-entry', { danger: hasOwnershipDrift }]" @click="openOwnershipRepair"><span><strong>{{ $t('trading.position_ownership_title') }}</strong><small>{{ hasOwnershipDrift ? $t('trading.position_ownership_drift_desc') : $t('trading.position_ownership_summary') }}</small></span><em :class="{ danger: hasOwnershipDrift }">{{ $t(hasOwnershipDrift ? 'trading.position_ownership_blocked' : 'trading.position_ownership_normal') }}</em><van-icon name="arrow" /></button>
              <div v-if="positions.length" class="record-list"><article v-for="(item, index) in positions" :key="item.id || item.symbol || index" class="record-card"><div class="record-head"><div class="record-instrument"><strong>{{ item.symbol || strategySymbol }}</strong><small v-if="item.symbol_name" class="record-company">{{ item.symbol_name }}</small></div><span>{{ sideText(item.side) }} · {{ positionLeverage(item) }}×</span></div><dl><div><dt>{{ $t('live_detail.quantity') }}</dt><dd>{{ number(item.quantity) }}</dd></div><div><dt>{{ $t('live_detail.positionCostValue') }}</dt><dd>{{ money(positionCost(item)) }} / {{ money(positionValue(item)) }}</dd></div><div><dt>{{ $t('live_detail.averageCurrentPrice') }}</dt><dd>{{ number(item.entry_price) }} / {{ number(item.current_price) }}</dd></div><div><dt>{{ $t('live_detail.unrealizedRoi') }}</dt><dd :class="pnlClass(item.unrealized_pnl)">{{ signedMoney(item.unrealized_pnl) }} / {{ signedPercent(positionRoi(item)) }}</dd></div></dl></article></div><van-empty v-else :description="$t('trading.no_positions')" />
            </article>
            <article class="content-card equity-card"><div class="section-title-row compact"><h3>{{ $t('live_detail.equityCurve') }}</h3><span>{{ $t('live_detail.realtimeData') }}</span></div><div v-if="equityPoints.length >= 2" class="equity-chart"><div class="chart-value-row"><strong>{{ money(performanceSummary.latestEquity) }} {{ currency }}</strong><span :class="pnlClass(performanceSummary.netPnl)">{{ signedMoney(performanceSummary.netPnl) }}</span></div><svg viewBox="0 0 320 132" preserveAspectRatio="none" role="img" :aria-label="$t('live_detail.equityCurve')"><line v-for="y in [18, 50, 82, 114]" :key="y" x1="0" :y1="y" x2="320" :y2="y" class="chart-grid-line" /><polygon :points="equityAreaPoints" class="equity-area" /><polyline :points="equityPolyline" class="equity-line" /></svg><div class="chart-axis"><span>{{ curveStartLabel }}</span><span>{{ curveEndLabel }}</span></div></div><van-empty v-else :description="$t('live_detail.noEquity')" /></article>
          </section>
        </van-tab>

        <van-tab :title="$t('live_detail.tabTrades')" name="trades"><section class="tab-panel">
          <article class="content-card">
            <div class="section-title-row"><div><h3>{{ $t('live_detail.tradeSettlement') }}</h3><p>{{ $t('live_detail.settlementHint') }}</p></div><span>{{ $t('live_detail.recordCount', { count: trades.length }) }}</span></div>
            <div class="settlement-grid"><article v-for="item in settlementItems" :key="item.key"><span>{{ item.label }}</span><strong :class="item.tone">{{ item.value }}</strong><small v-if="item.hint">{{ item.hint }}</small></article></div>
            <div v-if="Number(costSummary.pnl_pending_count || 0)" class="inline-warning"><van-icon name="warning-o" />{{ $t('live_detail.settlementPending', { count: costSummary.pnl_pending_count }) }}</div>
          </article>
          <div v-if="trades.length" class="record-list trade-list"><article v-for="(item, index) in pagedTrades" :key="item.id || index" class="record-card"><div class="record-head"><div><strong>{{ tradeTypeText(item) }}</strong><small v-if="!isAccountAdjustment(item)">{{ item.symbol || strategySymbol }}</small><small v-if="!isAccountAdjustment(item) && item.symbol_name" class="record-company">{{ item.symbol_name }}</small></div><time>{{ time(item.created_at) }}</time></div><template v-if="isAccountAdjustment(item)"><p class="account-adjustment-hint">{{ $t('live_detail.accountAdjustmentHint') }}</p><dl><div><dt>{{ $t('live_detail.accountAdjustment') }}</dt><dd>{{ signedMoney(tradePnl(item)) }}</dd></div></dl></template><dl v-else><div><dt>{{ $t('live_detail.referencePrice') }}</dt><dd>{{ number(item.reference_price) }}</dd></div><div><dt>{{ $t('live_detail.executionPrice') }}</dt><dd>{{ number(item.trade_price ?? item.price) }}</dd></div><div><dt>{{ $t('live_detail.deviation') }}</dt><dd>{{ signedPercent(item.price_deviation_pct) }}</dd></div><div><dt>{{ $t('live_detail.quantity') }}</dt><dd>{{ number(item.quantity ?? item.amount) }}</dd></div><div><dt>{{ $t('live_detail.amount') }}</dt><dd>{{ money(item.value) }}</dd></div><div><dt>{{ $t('live_detail.exchangePnl') }}</dt><dd :class="pnlClass(exchangePnl(item))">{{ signedMoney(exchangePnl(item)) }}</dd></div><div><dt>{{ $t('live_detail.systemPnl') }}</dt><dd :class="pnlClass(tradePnl(item))">{{ signedMoney(tradePnl(item)) }}</dd></div><div><dt>{{ $t('live_detail.commission') }}</dt><dd>{{ tradeFeeText(item) }}</dd></div><div v-if="tradeReasonText(item)" class="trade-reason"><dt>{{ $t('live_detail.exitReason') }}</dt><dd>{{ tradeReasonText(item) }}</dd></div></dl><div v-if="item.exchange_order_id" class="record-foot"><span>{{ $t('live_detail.executionId') }}</span><code>{{ item.exchange_order_id }}</code></div>
            <details v-if="item.children && item.children.length > 1" class="fill-details">
              <summary>{{ $t('live_detail.fillCount', { count: item.children.length }) }}</summary>
              <article v-for="fill in item.children" :key="fill.id" class="fill-record">
                <div class="record-head"><strong>{{ $t('live_detail.partialFill') }}</strong><time>{{ time(fill.created_at) }}</time></div>
                <dl>
                  <div><dt>{{ $t('live_detail.quantity') }}</dt><dd>{{ number(fill.quantity) }}</dd></div>
                  <div><dt>{{ $t('live_detail.executionPrice') }}</dt><dd>{{ number(fill.trade_price) }}</dd></div>
                  <div><dt>{{ $t('live_detail.amount') }}</dt><dd>{{ money(fill.value) }}</dd></div>
                  <div><dt>{{ $t('live_detail.commission') }}</dt><dd>{{ tradeFeeText(fill) }}</dd></div>
                  <div><dt>{{ $t('live_detail.systemPnl') }}</dt><dd :class="pnlClass(tradePnl(fill))">{{ signedMoney(tradePnl(fill)) }}</dd></div>
                </dl>
              </article>
            </details>
          </article></div><van-empty v-else :description="$t('trading.no_trades')" />
          <AppPagination v-if="tradePageCount > 1" v-model="tradePage" class="record-pagination" @change="revealTabStart" :total-items="trades.length" :items-per-page="pageSize" :show-page-size="3" force-ellipses />
        </section></van-tab>

        <van-tab v-if="aiDecisionEnabled" :title="$t('live_detail.tabAiDecisions')" name="ai-decisions"><section class="tab-panel"><div v-if="aiDecisions.length" class="record-list"><article v-for="(item, index) in aiDecisions" :key="item.decision_uid || index" class="record-card decision-card"><div class="record-head"><div><span :class="['decision-pill', decisionTone(item)]">{{ decisionText(item) }}</span><strong>{{ tradeActionLabel(item.action) }} · {{ item.symbol || strategySymbol }}</strong></div><time>{{ time(item.created_at) }}</time></div><div class="decision-meta"><span>{{ $t('live_detail.provider') }} · {{ item.provider || '-' }}</span><span v-if="item.model">{{ $t('live_detail.model') }} · {{ item.model }}</span><span>{{ $t('live_detail.confidence') }} · {{ percent(Number(item.confidence || 0) * 100) }}</span><span>{{ Number(item.latency_ms || 0) }} ms</span></div><p>{{ item.reason || '-' }}</p></article></div><van-empty v-else :description="$t('live_detail.noAiDecisions')" /></section></van-tab>

        <van-tab :title="$t('live_detail.tabReview')" name="review">
          <StrategyReviewAssistant :key="strategyId" :strategy-id="strategyId" :strategy-name="strategy.strategy_name || strategy.name" />
        </van-tab>

        <van-tab :title="$t('live_detail.tabLogs')" name="logs"><section class="tab-panel"><div v-if="logs.length" class="log-filter-tabs"><button v-for="item in logFilterOptions" :key="item.value" type="button" :class="['log-filter-tab', `level-${item.value}`, { active: logFilter === item.value }]" :aria-pressed="logFilter === item.value" @click="logFilter = item.value"><span>{{ item.label }}</span><em>{{ item.count > 99 ? '99+' : item.count }}</em></button></div><div v-if="filteredLogs.length" class="log-list"><article v-for="(item, index) in pagedLogs" :key="item.id || index" :class="['log-card', `level-${normalizeLogLevel(item)}`]"><div class="log-meta"><time>{{ time(item.created_at || item.timestamp) }}</time><span :class="['log-level', `level-${normalizeLogLevel(item)}`]">{{ logLevelText(item) }}</span></div><p>{{ logSummary(item) }}</p><details v-if="rawLogText(item) !== logSummary(item)"><summary>{{ $t('live_detail.technicalDetails') }}</summary><code>{{ rawLogText(item) }}</code></details></article></div><van-empty v-else :description="$t(logs.length ? 'live_detail.noFilteredLogs' : 'trading.no_logs')" />
          <AppPagination v-if="logPageCount > 1" v-model="logPage" class="record-pagination" @change="revealTabStart" :total-items="filteredLogs.length" :items-per-page="pageSize" :show-page-size="3" force-ellipses />
        </section></van-tab>
      </van-tabs>
    </template>

    <van-empty v-else :description="$t('audit.loadFailed')"><van-button @click="load">{{ $t('common.retry') }}</van-button></van-empty>
    <van-popup v-model:show="showOwnershipRepair" position="bottom" round teleport="body" class="ownership-sheet">
      <div class="sheet-head"><div><strong>{{ $t('trading.position_ownership_title') }}</strong><small>{{ $t('trading.position_ownership_risk_title') }}</small></div><button type="button" :aria-label="$t('common.close')" @click="showOwnershipRepair = false"><van-icon name="cross" /></button></div><div class="sheet-warning"><van-icon name="warning-o" /><span>{{ $t('trading.position_ownership_risk_desc') }}</span></div><van-loading v-if="ownershipLoading" class="section-loading" vertical>{{ $t('common.loading') }}</van-loading>
      <van-empty v-else-if="ownershipFailed" :description="$t('trading.position_ownership_load_failed')"><van-button type="primary" @click="loadOwnership()">{{ $t('common.retry') }}</van-button></van-empty>
      <div v-else-if="ownershipRows.length" class="record-list"><article v-for="row in ownershipRows" :key="`${row.symbol}:${row.side}`" class="ownership-card"><div class="record-head"><div><strong>{{ row.symbol }}</strong><small>{{ sideText(row.side) }}</small></div><em :class="{ danger: row.status === 'drift_blocked' }">{{ $t(row.status === 'drift_blocked' ? 'trading.position_ownership_blocked' : 'trading.position_ownership_normal') }}</em></div><dl><div><dt>{{ $t('trading.position_ownership_account') }}</dt><dd>{{ ownershipQty(row.account_qty) }}</dd></div><div><dt>{{ $t('trading.position_ownership_strategy') }}</dt><dd>{{ ownershipQty(row.strategy_qty) }}</dd></div><div><dt>{{ $t('trading.position_ownership_protected') }}</dt><dd>{{ ownershipQty(row.protected_qty) }}</dd></div><div><dt>{{ $t('trading.position_ownership_unknown') }}</dt><dd :class="{ loss: ownershipHasUnknown(row) }">{{ ownershipQty(row.unknown_qty) }}</dd></div></dl><div class="ownership-actions"><van-button v-if="ownership.advanced_coexistence_available && (row.coexistence_mode !== 'advanced' || ownershipHasUnknown(row))" size="small" type="warning" plain :loading="ownershipRepairKey === `${row.symbol}:${row.side}:protect_manual`" @click="repairOwnership(row, 'protect_manual')">{{ $t('trading.position_ownership_protect') }}</van-button><van-button v-else-if="row.coexistence_mode === 'advanced'" size="small" plain :loading="ownershipRepairKey === `${row.symbol}:${row.side}:strict_mode`" @click="repairOwnership(row, 'strict_mode')">{{ $t('trading.position_ownership_use_strict') }}</van-button><van-button size="small" type="primary" plain :loading="ownershipRepairKey === `${row.symbol}:${row.side}:recheck`" @click="repairOwnership(row, 'recheck')">{{ $t('trading.position_ownership_recheck') }}</van-button></div></article></div><van-empty v-else :description="$t('trading.no_positions')" />
    </van-popup>
  </div>
</template>

<script>
import AppPagination from '@/components/AppPagination.vue'
import StrategyReviewAssistant from '@/components/StrategyReviewAssistant.vue'
import { showConfirmDialog, showToast } from 'vant'
import { strategyApi } from '@/api'
import { strategyStopPending, waitForStrategyCommand } from '@/utils/strategyCommandPolling'
import { strategyStopFeedback } from '@/utils/strategyStopFeedback'
import { strategyExecutions } from '@/utils/strategyTrades'
import { translateStrategyRuntimeMessage } from '@/utils/strategyLogs'

const EXIT_TYPES = ['close_long', 'close_short', 'reduce_long', 'reduce_short', 'sell', 'close', 'liquidation']

export default {
  components: { AppPagination, StrategyReviewAssistant },
  name: 'StrategyDetail',
  data() {
    return {
      strategy: null,
      positions: [],
      trades: [],
      tradeStats: null,
      ledgerFailed: false,
      tradePage: 1,
      logs: [],
      logFilter: 'all',
      logPage: 1,
      pageSize: 10,
      equityCurve: [],
      performance: {},
      costSummary: {},
      aiDecisions: [],
      gridOrders: [],
      gridOrderSummary: {},
      ownership: { items: [], status: 'ok', advanced_coexistence_available: false },
      activeTab: 'overview',
      loading: false,
      detailFailed: false,
      exposureReady: false,
      actionLoading: false,
      ownershipLoading: false,
      ownershipFailed: false,
      gridOrdersLoading: false,
      gridOrdersFailed: false,
      gridOrdersTimer: null,
      gridOrdersRequestId: 0,
      ownershipRepairKey: '',
      showOwnershipRepair: false,
      stopCommandTrackers: new Set(),
      stopReleasePending: false,
      runtimeTimer: null,
      runtimeChecking: false,
      runtimeCheckFailed: false,
      componentActive: true
    }
  },
  computed: {
    gridAuditWarning() {
      if (this.gridOrderSummary.sync_error === 'grid_exchange_reconciliation_pending') return this.$t('gridAudit.reconciliationHint')
      if (this.gridOrderSummary.sync_error === 'grid_exchange_orders_unverified') return this.$t('gridAudit.unverifiedHint')
      return this.$t('trading.grid_orders_sync_failed')
    },
    strategyId() { return Number(this.$route.params.id) },
    runtimeHealth() { return this.strategy?.runtime_health && typeof this.strategy.runtime_health === 'object' ? this.strategy.runtime_health : {} },
    isRunning() { return String(this.strategy?.status || '').toLowerCase() === 'running' },
    isStopping() {
      return strategyStopPending(this.strategy) ||
        Array.from(this.stopCommandTrackers).some(key => key.startsWith(`${this.strategyId}:`))
    },
    statusText() { const key = `trading.${this.isStopping ? 'stopping' : this.strategy?.status || 'stopped'}`; const value = this.$t(key); return value === key ? String(this.strategy?.status || '-') : value },
    statusTone() { return this.needsAttention ? 'attention' : this.isRunning ? 'running' : 'stopped' },
    healthState() { if (this.runtimeHealth.position_drift_blocked || Number(this.runtimeHealth.position_drift_count || 0) > 0) return 'degraded'; return String(this.runtimeHealth.health || (this.isRunning ? 'unknown' : 'inactive')).toLowerCase() },
    healthText() { return this.$t(`live_detail.${['healthy', 'degraded', 'stale', 'offline', 'inactive'].includes(this.healthState) ? this.healthState : 'unknown'}`) },
    healthTone() { return `health-${this.healthState}` },
    runtimeErrorText() {
      const message = this.strategy?.error_message || this.runtimeHealth.last_error || ''
      return message ? translateStrategyRuntimeMessage(message, (key, params) => this.$t(key, params), this.runtimeHealth.exchange_error) : ''
    },
    needsAttention() { return Boolean(this.runtimeErrorText) || ['degraded', 'stale', 'offline'].includes(this.healthState) || Number(this.runtimeHealth.failed_orders || 0) > 0 || Boolean(this.runtimeHealth.position_drift_blocked) },
    runtimeLatency() { const value = this.runtimeHealth.latency_ms ?? this.runtimeHealth.loop_latency_ms; return Number.isFinite(Number(value)) ? Number(value) : '-' },
    pendingCount() { return Number(this.runtimeHealth.pending_orders || 0) },
    pendingLabel() { return this.$t(this.isLiveStrategy ? 'live_detail.pendingOrders' : 'live_detail.pendingSignals') },
    lastActivity() { return this.runtimeHealth.last_heartbeat_at || this.strategy?.trading_config?.last_execution_time || this.strategy?.trading_config?.last_signal_time || this.strategy?.updated_at || this.strategy?.created_at },
    executionMode() { return this.strategy?.execution_mode === 'live' ? 'live' : 'signal' },
    executionModeText() { return this.$t(`indicator_bot.execution_mode_${this.executionMode}`) },
    isLiveStrategy() { return this.executionMode === 'live' },
    strategySymbol() { return String(this.strategy?.symbol || this.strategy?.trading_config?.symbol || '-') },
    exchangeId() { return String(this.strategy?.exchange_config?.exchange_id || this.strategy?.trading_config?.exchange_id || '').toLowerCase() },
    exchangeName() { const labels = { binance: 'Binance', okx: 'OKX', bybit: 'Bybit', gate: 'Gate.io', bitget: 'Bitget', htx: 'HTX', huobi: 'HTX', alpaca: 'Alpaca' }; return labels[this.exchangeId] || (this.exchangeId ? this.exchangeId.toUpperCase() : '') },
    leverage() { const value = Number(this.strategy?.trading_config?.leverage ?? this.strategy?.leverage ?? 1); return Number.isFinite(value) && value > 0 ? value : 1 },
    marketType() { return String(this.strategy?.trading_config?.market_type || this.strategy?.market_type || 'spot').toLowerCase() },
    marketTypeText() { return this.$t(this.marketType === 'spot' ? 'live_detail.spot' : 'live_detail.perpetual') },
    currency() { const explicit = String(this.strategy?.quote_currency || this.strategy?.currency || this.strategy?.trading_config?.quote_currency || '').toUpperCase(); if (explicit) return explicit; const symbol = this.strategySymbol.replace(/^[^:]+:/, '').replace(/@(spot|swap|future|futures)$/i, ''); if (symbol.includes('/')) return symbol.split('/')[1].toUpperCase(); const market=String(this.strategy?.market||this.strategy?.trading_config?.market||'').toLowerCase();if(market==='hkstock'||/\.HK$/i.test(symbol))return 'HKD';return ['alpaca','ibkr','tiger','webull','forthright'].includes(this.exchangeId)?'USD':'USDT' },
    financialSuffix() { return this.isLiveStrategy ? this.currency : this.$t('live_detail.virtualAccount') },
    financialContext() { return this.$t(this.isLiveStrategy ? 'live_detail.netPnlBasis' : 'live_detail.virtualBasis') },
    todayPnl() { return this.finite(this.strategy?.today_pnl) },
    executionTrades() { return strategyExecutions(this.trades) },
    performanceSummary() {
      const capital = this.finite(this.strategy?.initial_capital ?? this.strategy?.trading_config?.initial_capital) ?? 0
      const lastCurve = this.equityPoints.length ? this.equityPoints[this.equityPoints.length - 1].value : null
      const latestEquity = this.finite(this.performance.latest_equity) ?? lastCurve ?? (capital + (this.finite(this.strategy?.total_pnl) ?? 0))
      const netPnl = latestEquity - capital
      const totalReturnPct = this.finite(this.performance.total_return_pct) ?? (capital ? netPnl / capital * 100 : 0)
      const maxDrawdownPct = this.finite(this.performance.max_drawdown_pct) ?? this.curveMaxDrawdown
      const { completedTrades, wins } = this.settlementCounts()
      return {
        capital, latestEquity, netPnl, totalReturnPct, maxDrawdownPct,
        winRate: completedTrades ? wins / completedTrades * 100 : 0,
        wins, completedTrades, grossExposure: this.finite(this.runtimeHealth.gross_exposure) ?? 0
      }
    },
    equityPoints() { return (Array.isArray(this.equityCurve) ? this.equityCurve : []).map(item => ({ value: this.finite(item?.equity ?? item?.value), time: item?.timestamp || item?.time || item?.created_at })).filter(item => item.value != null) },
    curveMaxDrawdown() { let peak = this.equityPoints[0]?.value || 0; let max = 0; this.equityPoints.forEach(({ value }) => { peak = Math.max(peak, value); if (peak > 0) max = Math.max(max, (peak - value) / peak * 100) }); return max },
    chartCoordinates() { const values = this.equityPoints.map(item => item.value); if (values.length < 2) return []; const min = Math.min(...values); const max = Math.max(...values); const range = max - min || 1; return values.map((value, index) => ({ x: index / (values.length - 1) * 320, y: 116 - (value - min) / range * 96 })) },
    equityPolyline() { return this.chartCoordinates.map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ') },
    equityAreaPoints() { return this.chartCoordinates.length ? `0,126 ${this.equityPolyline} 320,126` : '' },
    curveStartLabel() { return this.shortTime(this.equityPoints[0]?.time) }, curveEndLabel() { return this.shortTime(this.equityPoints[this.equityPoints.length - 1]?.time) },
    isGridStrategy() { const config = this.strategy?.trading_config || {}; const type = String(this.strategy?.resolved_bot_type || this.strategy?.bot_type || config.bot_type || config.executor_type || '').toLowerCase().replace(/-/g, '_'); const params = config.bot_params && typeof config.bot_params === 'object' ? config.bot_params : {}; const keys = Object.keys(params).map(key => key.toLowerCase().replace(/_/g, '')); return type === 'grid' || ['gridcount', 'lowerprice', 'upperprice'].every(key => keys.includes(key)) || String(this.strategy?.template_key || config.template_key || '').toLowerCase().includes('robot_v2_grid') || String(this.runtimeHealth.trigger_mode || '').toLowerCase() === 'exchange_resting_orders' },
    aiDecisionEnabled() { return Boolean(this.strategy?.trading_config?.ai_decision_filter) },
    hasOpenExposure() { return this.positions.length > 0 || this.pendingCount > 0 }, hasRetainedLivePosition() { return !this.isRunning && this.isLiveStrategy && this.positions.length > 0 }, hasRetainedVirtualPosition() { return !this.isRunning && !this.isLiveStrategy && Math.abs(this.performanceSummary.grossExposure) > 1e-8 }, hasUnmanagedPosition() { return !this.isRunning && this.positions.length > 0 },
    logFilterOptions() { return ['all', 'trade', 'signal', 'warning', 'error'].map(value => ({ value, label: this.$t(`live_detail.log${value.replace(/^./, letter => letter.toUpperCase())}`), count: value === 'all' ? this.logs.length : this.logs.filter(item => this.normalizeLogLevel(item) === value).length })) },
    filteredLogs() { return this.logFilter === 'all' ? this.logs : this.logs.filter(item => this.normalizeLogLevel(item) === this.logFilter) },
    tradePageCount() { return Math.max(1, Math.ceil(this.trades.length / this.pageSize)) },
    pagedTrades() { const start = (this.tradePage - 1) * this.pageSize; return this.trades.slice(start, start + this.pageSize) },
    logPageCount() { return Math.max(1, Math.ceil(this.filteredLogs.length / this.pageSize)) },
    pagedLogs() { const start = (this.logPage - 1) * this.pageSize; return this.filteredLogs.slice(start, start + this.pageSize) },
    ownershipRows() { return Array.isArray(this.ownership?.items) ? this.ownership.items : [] }, hasOwnershipDrift() { return this.ownership?.status === 'drift_blocked' || this.ownershipRows.some(row => row.status === 'drift_blocked') },
    settlementItems() { const s = this.costSummary || {}; const items = [{ key: 'gross', label: this.$t('live_detail.grossRealized'), value: this.signedMoney(s.gross_realized_pnl), tone: this.pnlClass(s.gross_realized_pnl) }, { key: 'open', label: this.$t('live_detail.openingCommission'), value: this.expense(s.opening_commission), tone: this.pnlClass(-Number(s.opening_commission || 0)) }, { key: 'close', label: this.$t('live_detail.closingCommission'), value: this.expense(s.closing_commission), tone: this.pnlClass(-Number(s.closing_commission || 0)) }]; const broker = [{ key: 'regulatory', label: this.$t('live_detail.regulatoryFees'), raw: s.regulatory_payment }, { key: 'adr', label: this.$t('live_detail.adrFees'), raw: s.adr_payment }, { key: 'marginInterest', label: this.$t('live_detail.marginInterest'), raw: s.margin_interest_payment }, { key: 'brokerOther', label: this.$t('live_detail.otherBrokerFees'), raw: s.other_broker_payment }]; if (s.broker_activity_applicable || broker.some(item => Math.abs(Number(item.raw || 0)) > 0)) broker.forEach(item => items.push({ ...item, value: this.signedMoney(item.raw), tone: this.pnlClass(item.raw) })); if (s.slippage_cost != null) items.push({ key: 'slippage', label: this.$t('live_detail.slippageCost'), value: this.expense(s.slippage_cost), tone: this.pnlClass(-Number(s.slippage_cost || 0)) }); items.push({ key: 'funding', label: this.$t('live_detail.fundingPayment'), value: this.signedMoney(s.funding_payment), tone: this.pnlClass(s.funding_payment) }, ...(this.finite(s.account_adjustment) != null && Number(s.account_adjustment) !== 0 ? [{ key: 'adjustment', label: this.$t('live_detail.accountAdjustment'), value: this.signedMoney(s.account_adjustment), tone: '', hint: this.$t('live_detail.accountAdjustmentHint') }] : []), { key: 'net', label: this.$t('live_detail.netRealized'), value: this.signedMoney(s.net_realized_pnl), tone: this.pnlClass(s.net_realized_pnl) }); return items },

  },
  watch: {
    activeTab() { return this.syncGridOrderPolling() },
    strategyId() { this.stopGridOrderPolling(); this.gridOrders = []; this.gridOrderSummary = {}; this.gridOrdersFailed = false; return this.syncGridOrderPolling() },
    logFilter() { this.logPage = 1 }
  },
  mounted() {
    this.componentActive = true
    document.addEventListener('visibilitychange', this.syncVisibility)
    this.load()
  },
  beforeUnmount() {
    this.componentActive = false
    clearTimeout(this.runtimeTimer)
    this.stopGridOrderPolling()
    document.removeEventListener('visibilitychange', this.syncVisibility)
    this.stopCommandTrackers.clear()
  },
  methods: {
    syncVisibility() {
      void this.syncGridOrderPolling()
      clearTimeout(this.runtimeTimer)
      if (!document.hidden && this.strategy) return this.checkRuntime()
    },
    scheduleRuntimeCheck() {
      clearTimeout(this.runtimeTimer)
      if (this.componentActive && !document.hidden && this.strategy) {
        this.runtimeTimer = setTimeout(() => this.checkRuntime(), 15000)
      }
    },
    async checkRuntime() {
      if (this.runtimeChecking || !this.componentActive || document.hidden) return
      const id = this.strategyId
      const previous = this.strategy
      const current = () => this.componentActive && !document.hidden && this.strategyId === id &&
        this.strategy === previous && !this.actionLoading && !this.loading &&
        !this.stopReleasePending && !this.stopCommandTrackers.size
      this.runtimeChecking = true
      try {
        if (!previous || !current()) return
        const { data } = await strategyApi.getDetail(id, { suppressErrorToast: true })
        if (!current()) return
        if (!data?.status || Number(data.id) !== id) throw new Error('invalid_strategy_detail')
        this.runtimeCheckFailed = false
        if (data.status !== previous.status || data.desired_runtime_epoch !== previous.desired_runtime_epoch ||
            data.execution_mode !== previous.execution_mode || strategyStopPending(data) !== strategyStopPending(previous)) {
          await this.load()
        } else {
          this.strategy = data
        }
      } catch {
        if (current()) this.runtimeCheckFailed = true
      } finally {
        this.runtimeChecking = false
        this.scheduleRuntimeCheck()
      }
    },
    async revealTabStart() {
      await this.$nextTick()
      const tabs = this.$refs.detailTabs?.$el
      if (tabs && tabs.getBoundingClientRect().top < 46) {
        tabs.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    },
    settlementCounts() {
      if (this.ledgerFailed) return { completedTrades: null, wins: null }
      const completedTrades = this.finite(this.tradeStats?.completed_trades)
      const wins = this.finite(this.tradeStats?.wins)
      if (Number.isInteger(completedTrades) && Number.isInteger(wins) && wins >= 0 && wins <= completedTrades) {
        return { completedTrades, wins }
      }
      const settled = this.executionTrades
        .filter(item => this.isExitTrade(item))
        .map(item => this.finite(item.net_pnl ?? item.profit))
        .filter(value => value != null)
      return { completedTrades: settled.length, wins: settled.filter(value => value > 0).length }
    },
    async followStopRelease() {
      if (this.stopReleasePending || !this.componentActive || !strategyStopPending(this.strategy)) return
      const id = this.strategyId
      const current = () => this.componentActive && this.strategyId === id && strategyStopPending(this.strategy)
      this.stopReleasePending = true
      try {
        const result = await waitForStrategyCommand(() => strategyApi.getDetail(id), {
          shouldContinue: current,
          isPending: strategyStopPending,
          intervalMs: 2000
        })
        if (result?.data && current()) await this.load()
        else if (current()) this.detailFailed = true
      } catch {
        if (current()) this.detailFailed = true
      } finally {
        this.stopReleasePending = false
      }
    },
    async load() {
      if (this.loading) return
      this.loading = true
      this.exposureReady = false
      this.detailFailed = false
      try {
        const [detail, positions, ledger, logs, performance, curve, decisions] = await Promise.allSettled([
          strategyApi.getDetail(this.strategyId),
          strategyApi.getPositions(this.strategyId),
          strategyApi.getTradeLedger(this.strategyId, 100, { group_by: 'order' }),
          strategyApi.getLogs(this.strategyId, 1000),
          strategyApi.getPerformance(this.strategyId),
          strategyApi.getEquityCurve(this.strategyId),
          strategyApi.getAiDecisions(this.strategyId)
        ])
        this.exposureReady = detail.status === 'fulfilled' && positions.status === 'fulfilled'
        this.detailFailed = [detail, positions, ledger, logs, performance, curve].some(result => result.status === 'rejected')
        this.runtimeCheckFailed = detail.status !== 'fulfilled' || !detail.value.data?.status
        if (detail.status === 'fulfilled') this.strategy = detail.value.data
        this.positions = positions.status === 'fulfilled' ? positions.value.data || [] : []
        this.ledgerFailed = ledger.status === 'rejected'
        const ledgerData = ledger.status === 'fulfilled' ? ledger.value.data || {} : {}
        this.trades = ledgerData.items || []
        this.tradeStats = ledgerData.trade_stats ?? null
        this.tradePage = Math.min(this.tradePage, Math.max(1, Math.ceil(this.trades.length / this.pageSize)))
        this.costSummary = ledgerData.cost_summary || {}
        this.logs = logs.status === 'fulfilled' ? logs.value.data || [] : []
        this.logPage = Math.min(this.logPage, Math.max(1, Math.ceil(this.filteredLogs.length / this.pageSize)))
        this.performance = performance.status === 'fulfilled' ? performance.value.data || {} : {}
        this.equityCurve = curve.status === 'fulfilled' ? curve.value.data || [] : []
        this.aiDecisions = decisions.status === 'fulfilled' ? decisions.value.data || [] : []
        if (this.isLiveStrategy) await this.loadOwnership(false)
        else this.ownership = { items: [], status: 'ok', advanced_coexistence_available: false }
        if (this.isGridStrategy) await this.loadGridOrders(false)
        else {
          this.gridOrders = []
          this.gridOrderSummary = {}
        }
      } finally {
        this.loading = false
        void this.followStopRelease()
        this.scheduleRuntimeCheck()
      }
    },
    async loadOwnership(showFailure = true) {
      if (this.ownershipLoading) return
      this.ownershipLoading = true
      this.ownershipFailed = false
      try {
        const response = await strategyApi.getPositionOwnership(this.strategyId)
        if (!Array.isArray(response?.data?.items)) throw new Error('invalid_ownership_snapshot')
        this.ownership = response.data
      } catch {
        this.ownershipFailed = true
        this.ownership = { items: [], status: 'unavailable', advanced_coexistence_available: false }
        if (showFailure) showToast({ message: this.$t('trading.position_ownership_load_failed'), type: 'fail' })
      } finally {
        this.ownershipLoading = false
      }
    },
    canPollGridOrders() { return this.componentActive && this.isGridStrategy && this.activeTab === 'grid-orders' && !document.hidden },
    stopGridOrderPolling() {
      clearTimeout(this.gridOrdersTimer)
      this.gridOrdersTimer = null
      this.gridOrdersRequestId++
      this.gridOrdersLoading = false
    },
    syncGridOrderPolling() {
      this.stopGridOrderPolling()
      if (this.canPollGridOrders()) return this.loadGridOrders(true)
    },
    async loadGridOrders(sync = false) {
      if (!this.strategyId || !this.componentActive || document.hidden || this.gridOrdersLoading) return
      clearTimeout(this.gridOrdersTimer)
      this.gridOrdersTimer = null
      const requestId = ++this.gridOrdersRequestId
      const strategyId = this.strategyId
      this.gridOrdersLoading = true
      try {
        const response = await strategyApi.getGridRestingOrders(strategyId, sync && this.isLiveStrategy)
        if (requestId !== this.gridOrdersRequestId || strategyId !== this.strategyId || !this.componentActive) return
        if (response?.code !== 1) throw new Error('grid_order_fetch_failed')
        const data = response.data || {}
        this.gridOrders = data.orders || data.items || []
        this.gridOrderSummary = data.summary || {}
        this.gridOrdersFailed = false
      } catch {
        if (requestId !== this.gridOrdersRequestId || strategyId !== this.strategyId || !this.componentActive) return
        this.gridOrdersFailed = true
      } finally {
        if (requestId === this.gridOrdersRequestId) {
          this.gridOrdersLoading = false
          if (this.canPollGridOrders()) {
            this.gridOrdersTimer = setTimeout(() => this.loadGridOrders(true), this.gridOrderSummary.sync_pending && !this.gridOrdersFailed ? 5000 : 15000)
          }
        }
      }
    },
    gridStatusLabel(value) {
      const status = String(value || 'unverified').toLowerCase()
      const normalized = { canceled: 'cancelled', partially_filled: 'partial', new: 'pending' }[status] || status
      const known = ['open', 'partial', 'filled', 'cancelled', 'not_open', 'unverified', 'pending', 'submitted', 'cancel_pending', 'rejected', 'failed']
      return this.$t(`gridAudit.status.${known.includes(normalized) ? normalized : 'unverified'}`)
    },
    async openOwnershipRepair() { this.showOwnershipRepair = true; await this.loadOwnership() },
    ownershipQty(value) { const amount = this.finite(value); return amount == null ? '-' : amount.toLocaleString(undefined, { maximumFractionDigits: 8 }) }, ownershipHasUnknown(row) { return Math.abs(Number(row?.unknown_qty || 0)) > Math.abs(Number(row?.tolerance || 0)) },
    async repairOwnership(row, action) {
      const key = `${row.symbol}:${row.side}:${action}`
      if (this.ownershipRepairKey || this.ownershipLoading || this.ownershipFailed) return
      const id = this.strategyId
      if (action !== 'recheck') {
        const protect = action === 'protect_manual'
        const confirmed = await this.confirmStrategyAction(
          protect ? 'trading.position_ownership_protect_confirm_title' : 'trading.position_ownership_strict_confirm_title',
          protect ? 'trading.position_ownership_protect_confirm' : 'trading.position_ownership_strict_confirm'
        )
        if (!confirmed || this.ownershipRepairKey) return
      }
      this.ownershipRepairKey = key
      try {
        await strategyApi.repairPositionOwnership({ id, symbol: row.symbol, side: row.side, action })
        if (!this.componentActive || id !== this.strategyId) return
        showToast({ message: this.$t('trading.position_ownership_repair_success'), type: 'success' })
        const [positions] = await Promise.all([strategyApi.getPositions(id), this.loadOwnership(false)])
        this.positions = positions?.data || []
      } catch {
        showToast({ message: this.$t('trading.position_ownership_repair_failed'), type: 'fail' })
      } finally {
        this.ownershipRepairKey = ''
      }
    },
    finite(value) { if (value == null || value === '' || !Number.isFinite(Number(value))) return null; return Number(value) }, number(value, digits = 8) { const amount = this.finite(value); return amount == null ? '-' : amount.toLocaleString(undefined, { maximumFractionDigits: digits }) }, money(value) { const amount = this.finite(value); return amount == null ? '—' : amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }, signedMoney(value) { const amount = this.finite(value); return amount == null ? '—' : `${amount > 0 ? '+' : ''}${this.money(amount)}` }, expense(value) { const amount = this.finite(value); return amount == null ? '—' : this.signedMoney(-Math.abs(amount)) }, percent(value) { const amount = this.finite(value); return amount == null ? '—' : `${Math.abs(amount).toFixed(2)}%` }, signedPercent(value) { const amount = this.finite(value); return amount == null ? '—' : `${amount > 0 ? '+' : ''}${amount.toFixed(2)}%` }, pnlClass(value) { const amount = Number(value || 0); return amount > 0 ? 'profit' : amount < 0 ? 'loss' : '' },
    time(value) { if (!value) return ''; const numeric = /^\d+(?:\.\d+)?$/.test(String(value)) ? Number(value) : null; const date = new Date(numeric != null ? numeric * (numeric < 1e12 ? 1000 : 1) : value); return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString() }, shortTime(value) { if (!value) return ''; const numeric = /^\d+(?:\.\d+)?$/.test(String(value)) ? Number(value) : null; const date = new Date(numeric != null ? numeric * (numeric < 1e12 ? 1000 : 1) : value); return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) },
    positionLeverage(item) { const value = this.finite(item?.leverage); return value != null && value > 0 ? value : this.leverage }, positionCost(item) { return Math.abs((this.finite(item?.entry_price) || 0) * (this.finite(item?.quantity) || 0)) }, positionValue(item) { return Math.abs((this.finite(item?.current_price) || 0) * (this.finite(item?.quantity) || 0)) }, positionRoi(item) { const direct = this.finite(item?.profit_pct_on_margin ?? item?.roi ?? item?.unrealized_pnl_percentage); if (direct != null) return direct; const margin = this.positionCost(item) / this.positionLeverage(item); return margin ? Number(item?.unrealized_pnl || 0) / margin * 100 : 0 },
    sideText(value) { const side = String(value || '').toLowerCase(); if (side === 'long' || side === 'buy') return this.$t('trading.side_long'); if (side === 'short' || side === 'sell') return this.$t('trading.side_short'); return value || '-' }, isExitTrade(item) { const type = String(item?.type || item?.side || '').toLowerCase(); return EXIT_TYPES.some(value => type === value || type.startsWith(`${value}_`)) }, tradePnl(item) { return this.finite(item?.net_pnl ?? item?.pnl ?? item?.profit ?? item?.realized_pnl) }, tradeFeeText(item) {
      if (item?.commission_ccy === 'MIXED') return '—'
      const value = this.finite(item?.total_commission ?? item?.commission_quote ?? item?.commission)
      const confirmed = ['actual', 'actual_zero', 'complete'].includes(String(item?.fee_status || ''))
      if (value === null || (value === 0 && !confirmed)) return '—'
      return `${this.money(value)} ${item?.commission_ccy === 'HKD' ? 'HKD' : this.currency}`
    }, exchangePnl(item) { const value = item?.exchange_pnl; return this.finite(value && typeof value === 'object' ? value.amount : value) },
    isAccountAdjustment(item) { return String(item?.type || '').toLowerCase() === 'bad_debt' },
    tradeTypeText(item) { if (this.isAccountAdjustment(item)) return this.$t('live_detail.badDebt'); const type = String(item?.type || item?.side || ''); const key = `trading.trade_${type.toLowerCase()}`; const translated = this.$t(key); return translated === key ? type || '-' : translated },
    tradeReasonText(item) {
      const reason = String(item?.close_reason || item?.reason || '').trim()
      if (!reason || !this.isExitTrade(item)) return ''
      const keys = { liquidation: 'reasonLiquidation', stop_loss: 'reasonStopLoss', take_profit: 'reasonTakeProfit', trailing_stop: 'reasonTrailingStop', time_limit: 'reasonTimeLimit', signal: 'reasonSignal', strategy: 'reasonSignal' }
      const suffix = keys[reason.toLowerCase()]
      return suffix ? this.$t(`live_detail.${suffix}`) : reason.replace(/_/g, ' ')
    },
    tradeActionLabel(action) { const key = `trading.trade_${String(action || '').toLowerCase()}`; const translated = this.$t(key); return translated === key ? action || '-' : translated }, decisionTone(item) { return item?.decision === 'reject' || item?.allowed === false ? 'reject' : item?.decision === 'pass' ? 'pass' : 'skipped' }, decisionText(item) { return this.$t(`live_detail.decision${this.decisionTone(item).replace(/^./, value => value.toUpperCase())}`) },
    rawLogText(item) { return typeof item === 'string' ? item : String(item?.message || item?.content || item?.event_type || '') },
    normalizeLogLevel(item) { const level = String(typeof item === 'string' ? 'info' : item?.level || item?.severity || 'info').trim().toLowerCase(); return level === 'warn' ? 'warning' : level },
    logLevelText(item) { const level = this.normalizeLogLevel(item); const key = `live_detail.log${level.replace(/^./, letter => letter.toUpperCase())}`; return this.$te(key) ? this.$t(key) : level },
    logSummary(item) {
      const raw = this.rawLogText(item)
      const localized = translateStrategyRuntimeMessage(
        raw,
        (key, params) => this.$t(key, params),
        item?.exchange_error
      )
      if (localized !== raw) return localized
      if (this.$te(raw)) return this.$t(raw, item?.params || item?.message_params || {})
      const text = raw.toLowerCase()
      if (/(position ownership drift|position_drift_detected|account and strategy positions differ)/.test(text)) return this.$t('trading.position_ownership_drift_event')
      if (/(open_long|enter_long|buy signal)/.test(text)) return this.$t('trading.event_open_long')
      if (/(open_short|enter_short|sell signal)/.test(text)) return this.$t('trading.event_open_short')
      if (/(close_long|exit_long)/.test(text)) return this.$t('trading.event_close_long')
      if (/(close_short|exit_short)/.test(text)) return this.$t('trading.event_close_short')
      if (/(pending_order|order pending)/.test(text)) return this.$t('trading.event_order_pending')
      if (/(error|failed|exception)/.test(text)) return this.$t('trading.event_run_error')
      return raw || this.$t('trading.no_recent_event')
    },
    edit() {
      if (this.isStopping || this.actionLoading || this.isRunning) return
      this.$router.push({ path: '/trading/create', query: { edit: this.strategyId } })
    },
    async start() {
      if (this.isStopping || this.isRunning || !this.exposureReady || this.actionLoading) return
      if (this.hasOpenExposure) {
        const confirmed = await this.confirmStrategyAction(
          'trading.restart_with_position_title', 'trading.restart_with_position_msg', { count: this.positions.length }
        )
        if (!confirmed || !this.exposureReady) return
      }
      this.actionLoading = true
      try {
        await strategyApi.start(this.strategyId)
        if (!this.componentActive) return
        showToast({ message: this.$t('trading.start_success'), type: 'success' })
        await this.load()
      } finally {
        this.actionLoading = false
      }
    },
    async confirmStop(closePositions) {
      let title = 'trading.confirm_stop_title'
      let message = 'trading.confirm_stop_msg'
      if (closePositions && this.isLiveStrategy) {
        title = 'trading.confirm_stop_close_title'
        message = 'trading.confirm_stop_close_msg'
      } else if (closePositions) {
        title = this.isRunning ? 'live_detail.stopAndClose' : 'live_detail.settleVirtual'
        message = 'live_detail.confirmVirtualSettlement'
      }
      if (await this.confirmStrategyAction(title, message)) await this.submitStop(closePositions)
    },
    async confirmCloseRetained() {
      if (await this.confirmStrategyAction('live_detail.closeRetainedTitle', 'live_detail.closeRetainedMessage')) {
        await this.submitStop(true)
      }
    },
    async confirmStrategyAction(title, message, params = {}) {
      const { strategyId, executionMode, strategy } = this
      if (this.loading || this.isStopping || this.actionLoading || !this.componentActive) return false
      const matches = candidate => candidate?.status && Number(candidate.id) === strategyId &&
        candidate.status === strategy?.status && candidate.execution_mode === executionMode &&
        candidate.desired_runtime_epoch === strategy?.desired_runtime_epoch && !strategyStopPending(candidate)
      try {
        await showConfirmDialog({ title: this.$t(title), message: this.$t(message, params) })
      } catch {
        return false
      }
      if (!this.componentActive || this.actionLoading || strategyId !== this.strategyId) return false
      this.actionLoading = true
      try {
        const latest = matches(this.strategy) && !this.loading ? await strategyApi.getDetail(strategyId) : null
        if (!this.componentActive || strategyId !== this.strategyId) return false
        if (!this.loading && !this.isStopping && matches(this.strategy) && matches(latest?.data)) return true
        showToast({ message: this.$t('live_detail.runtimeChanged'), type: 'fail' })
        await this.load()
        return false
      } catch {
        if (this.componentActive && strategyId === this.strategyId) this.runtimeCheckFailed = true
        return false
      } finally {
        this.actionLoading = false
      }
    },
    async submitStop(closePositions) {
      if (this.isStopping || this.actionLoading) return
      const strategyId = this.strategyId
      this.actionLoading = true
      try {
        const response = await strategyApi.stop(strategyId, closePositions)
        if (!this.componentActive || strategyId !== this.strategyId) return
        await this.handleStopResponse(response, closePositions)
      } finally {
        this.actionLoading = false
      }
    },
    async handleStopResponse(response, closePositions) {
      const feedback = strategyStopFeedback(response, key => this.$t(key), closePositions)
      showToast({ message: feedback.message, type: feedback.type })
      const commandId = Number(response?.data?.command_id)
      if (response?.data?.status === 'stopping' && commandId > 0) {
        this.trackStopCommand(this.strategyId, commandId, closePositions)
        return
      }
      await this.load()
    },
    async trackStopCommand(strategyId, commandId, closePositions) {
      const trackerKey = `${strategyId}:${commandId}`
      if (this.stopCommandTrackers.has(trackerKey)) return
      this.stopCommandTrackers.add(trackerKey)
      try {
        let response = null
        try {
          response = await waitForStrategyCommand(
            () => strategyApi.getCommandStatus(strategyId, commandId),
            { shouldContinue: () => this.componentActive }
          )
        } catch (error) {
          response = error?.response?.data || null
        }
        if (!this.componentActive) return
        if (response) {
          const feedback = strategyStopFeedback(response, key => this.$t(key), closePositions)
          showToast({ message: feedback.message, type: feedback.type })
        } else {
          showToast({ message: this.$t('strategyV2.commandStatusUnavailable'), type: 'fail' })
        }
        await this.load()
      } finally {
        this.stopCommandTrackers.delete(trackerKey)
      }
    },
    async remove() {
      if (this.isStopping || this.isRunning || this.actionLoading) return
      if (!this.exposureReady || this.hasOpenExposure) {
        if (this.hasOpenExposure) showToast({ message: this.$t('trading.delete_blocked_exposure'), type: 'fail' })
        return
      }
      const confirmed = await this.confirmStrategyAction('trading.confirm_delete_title', 'trading.confirm_delete_msg')
      if (!confirmed || !this.exposureReady || this.hasOpenExposure) return
      this.actionLoading = true
      try {
        await strategyApi.delete(this.strategyId)
        if (!this.componentActive) return
        showToast({ message: this.$t('trading.delete_success'), type: 'success' })
        this.$router.replace('/trading')
      } finally {
        this.actionLoading = false
      }
    }
  }
}
</script>

<style scoped src="./running-detail.css"></style>
