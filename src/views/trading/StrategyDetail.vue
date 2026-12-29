<template>
  <router-view v-if="reviewOpen" :strategy-id="strategyId" :strategy-name="strategy?.strategy_name || strategy?.name"
    :trade="reviewTrade" @back="closeReview" />
  <div v-show="!reviewOpen" class="page running-detail-page">
    <van-nav-bar safe-area-inset-top :title="$t('live_detail.title')" left-arrow @click-left="$router.back()">
      <template #right>
        <button v-if="strategy" type="button" class="review-link" @click="openReview()">
          <van-icon name="chat-o" />{{ $t('live_detail.tabReview') }}
        </button>
        <button type="button" class="nav-action" :aria-label="$t('live_detail.refresh')" :disabled="loading" @click="load"><van-icon name="replay" /></button>
      </template>
    </van-nav-bar>
    <div ref="detailScroll" class="detail-scroll">
      <van-loading v-if="loading && !strategy" class="loading" vertical>{{ $t('common.loading') }}</van-loading>
      <template v-else-if="strategy">
        <header class="strategy-identity">
          <h1>{{ strategy.strategy_name || strategy.name }}</h1>
          <div class="hero-tags">
            <strong>{{ strategySymbol }}</strong>
            <span v-if="strategy.trading_config?.ai_investment">{{ $t('runTools.ai') }} · {{ strategy.trading_config.ai_investment.model }} · {{ $t('runTools.' + strategy.trading_config.ai_investment.frequency) }}</span>
            <span :class="['status-pill', statusTone]">{{ statusText }}</span>
            <span>{{ executionModeText }}</span>
            <span v-if="exchangeName" class="exchange-pill">{{ exchangeName }}</span>
            <RunShare :key="strategyId" :strategy-id="strategyId" :ai="!!strategy.trading_config?.ai_investment" />
          </div>
          <InvestmentHealth v-if="isAiInvestment" :report="runtimeHealth.investment" />
          <InvestmentSettings v-if="strategy.trading_config?.ai_investment" :key="strategyId" :config="strategy.trading_config.ai_investment" />
        </header>

        <van-button v-if="externalCloseRow" type="primary" block :loading="!!ownershipRepairKey" :disabled="actionLoading || ownershipLoading || loading" @click="repairOwnership(externalCloseRow, 'reconcile_external_close')">
          {{ $t('trading.position_fix_action') }} · {{ externalCloseRow.symbol }}
        </van-button>
        <button v-else-if="runtimeErrorText" type="button" class="risk-card" @click="activeTab = 'logs'"><van-icon name="warning-o" /><span><strong>{{ $t('trading.strategy_run_error') }}</strong><small>{{ runtimeErrorText }}</small></span><van-icon name="arrow" /></button>
        <button v-else-if="hasOwnershipDrift" type="button" class="risk-card" @click="openOwnershipRepair"><van-icon name="warning-o" /><span><strong>{{ $t('trading.position_ownership_drift_title') }}</strong><small>{{ $t('trading.position_ownership_drift_desc') }}</small></span><van-icon name="arrow" /></button>
        <button v-else-if="hasUnmanagedPosition" type="button" class="risk-card" @click="activeTab = 'overview'"><van-icon name="warning-o" /><span><strong>{{ $t('trading.stopped_with_positions', { count: positions.length }) }}</strong><small>{{ $t('trading.stopped_with_positions_desc') }}</small></span><van-icon name="arrow" /></button>

        <van-button v-if="detailFailed || runtimeCheckFailed" class="partial-failure" block plain @click="load">{{ $t('audit.loadFailed') }}</van-button>

        <van-tabs v-model:active="activeTab" swipe-threshold="4" @change="revealTabStart">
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
              <section class="runtime-section">
                <details class="runtime-info">
                  <summary>
                    <span>{{ $t('live_detail.runtimeHealth') }} <strong :class="healthTone">{{ healthText }}</strong></span>
                    <span>{{ $t('live_detail.latency') }} <strong>{{ runtimeLatency }} ms</strong></span>
                    <span>{{ pendingLabel }} <strong>{{ pendingCount }}</strong></span>
                    <van-icon name="arrow-down" />
                  </summary>
                  <div class="hero-time">
                    <span v-if="strategy.created_at || strategy.createdAt">{{ $t('v2.live.createdAt') }} <time>{{ time(strategy.created_at || strategy.createdAt) }}</time></span>
                    <span>{{ $t('live_detail.startedAt') }} <time>{{ time(runtimeHealth.started_at || strategy.started_at) || '—' }}</time></span>
                    <span>{{ $t('live_detail.heartbeat') }} <time>{{ time(lastActivity) || '—' }}</time></span>
                  </div>
                </details>
                <div class="control-bar">
                  <van-button v-if="isStopping" disabled loading :loading-text="$t('trading.stopping')" />
                  <template v-else-if="isRunning"><van-button plain :loading="actionLoading" @click="confirmStop(false)">{{ $t('live_detail.pauseOnly') }}</van-button><van-button plain type="danger" :loading="actionLoading" @click="confirmStop(true)">{{ $t('live_detail.stopAndClose') }}</van-button></template>
                  <template v-else>
                    <van-button v-if="hasRetainedLivePosition" plain type="danger" :loading="actionLoading" @click="confirmCloseRetained">{{ $t('live_detail.closeRetainedPosition') }}</van-button>
                    <van-button v-if="hasRetainedVirtualPosition" plain type="danger" :loading="actionLoading" @click="confirmStop(true)">{{ $t('live_detail.settleVirtual') }}</van-button>
                    <van-button type="primary" :loading="actionLoading" :disabled="!exposureReady" @click="start">{{ $t('live_detail.start') }}</van-button>
                    <van-button v-if="!strategy.trading_config?.ai_investment" plain @click="edit">{{ $t('live_detail.edit') }}</van-button>
                    <van-button v-if="isAiInvestment" plain type="danger" :disabled="actionLoading || loading || !exposureReady" @click="deleteTargetId = strategyId">{{ $t('live_detail.delete') }}</van-button>
                    <van-button v-else plain type="danger" :disabled="hasOpenExposure || !exposureReady" @click="remove">{{ $t('live_detail.delete') }}</van-button>
                  </template>
                </div>
              </section>
              <section class="metric-section">
                <header>
                  <h2>{{ $t('live_detail.financialOverview') }} <small>{{ financialSuffix }}</small></h2>
                  <span>{{ financialContext }}</span>
                </header>
                <div class="metric-grid">
                  <article><span>{{ $t('live_detail.currentEquity') }}</span><strong>{{ money(performanceSummary.latestEquity) }}</strong></article>
                  <article><span>{{ $t('live_detail.cumulativeNetPnl') }}</span><strong :class="pnlClass(performanceSummary.netPnl)">{{ signedMoney(performanceSummary.netPnl) }}</strong></article>
                  <article><span>{{ $t('live_detail.strategyCapital') }}</span><strong>{{ money(performanceSummary.capital) }}</strong></article>
                  <article><span>{{ $t('live_detail.currentExposure') }}</span><strong>{{ money(performanceSummary.grossExposure) }}</strong></article>
                  <article><span>{{ $t('live_detail.leverage') }}</span><strong>{{ leverage }}× <small>{{ marketTypeText }}</small></strong></article>
                  <article><span>{{ $t('live_detail.todayPnl') }}</span><strong :class="pnlClass(todayPnl)">{{ signedMoney(todayPnl) }}</strong></article>
                  <article><span>{{ $t('live_detail.totalReturn') }}</span><strong :class="pnlClass(performanceSummary.totalReturnPct)">{{ signedPercent(performanceSummary.totalReturnPct) }}</strong></article>
                  <article><span>{{ $t('live_detail.maxDrawdown') }}</span><strong class="warning-value">{{ percent(performanceSummary.maxDrawdownPct) }}</strong></article>
                </div>
                <div class="win-summary">
                  <span>{{ $t('live_detail.winRate') }} <strong>{{ performanceSummary.completedTrades > 0 ? percent(performanceSummary.winRate) : '—' }}</strong></span>
                  <span v-if="performanceSummary.completedTrades > 0">{{ $t('live_detail.winRateSample', { wins: performanceSummary.wins, total: performanceSummary.completedTrades }) }}</span>
                  <span v-else>{{ $t('live_detail.completedTrades') }} {{ performanceSummary.completedTrades ?? '—' }}</span>
                </div>
              </section>
              <article class="content-card">
                <div class="section-title-row compact">
                  <h3>{{ $t('live_detail.currentPositions') }} <small>{{ positions.length }}</small></h3>
                  <button v-if="isLiveStrategy" type="button" :class="['ownership-entry', { danger: hasOwnershipDrift || ownershipFailed }]" @click="openOwnershipRepair">
                    {{ $t('trading.position_ownership_title') }}
                    <van-icon v-if="hasOwnershipDrift || ownershipFailed" name="warning-o" />
                    <van-icon name="arrow" />
                  </button>
                </div>
                <div v-if="isAiInvestment && exposureReady" class="allocation-cash">
                  <span>{{ $t('runTools.strategyCash') }}</span>
                  <strong v-if="allocation"><bdi>{{ money(allocation.cash) }} {{ currency }}</bdi> · <bdi>{{ allocationPercent(allocation.cash, allocation.nav) }}</bdi></strong>
                  <strong v-else>—</strong>
                </div>
                <div v-if="positions.length" class="record-list">
                  <article v-for="(item, index) in positions" :key="item.id || item.symbol || index" class="record-card">
                    <div class="record-head">
                      <div class="record-instrument">
                        <strong>{{ item.symbol || strategySymbol }}</strong>
                        <small v-if="item.symbol_name" class="record-company">{{ item.symbol_name }}</small>
                      </div>
                      <span>{{ sideText(item.side) }} · {{ positionLeverage(item) }}×</span>
                    </div>
                    <dl>
                      <div><dt>{{ $t('live_detail.quantity') }}</dt><dd>{{ number(item.quantity) }}</dd></div>
                      <div><dt>{{ $t('live_detail.positionCostValue') }}</dt><dd>{{ money(positionCost(item)) }} / {{ money(positionValue(item)) }}</dd></div>
                      <div><dt>{{ $t('live_detail.averageCurrentPrice') }}</dt><dd>{{ number(item.entry_price) }} / {{ number(item.current_price) }}</dd></div>
                      <div><dt>{{ $t('live_detail.unrealizedRoi') }}</dt><dd :class="pnlClass(item.unrealized_pnl)">{{ signedMoney(item.unrealized_pnl) }} / {{ signedPercent(positionRoi(item)) }}</dd></div>
                      <div v-if="isAiInvestment"><dt>{{ $t('runTools.navWeight') }}</dt><dd>{{ allocationPercent(positionValue(item), allocation?.nav) }}</dd></div>
                      <div v-if="isAiInvestment"><dt>{{ $t('runTools.holdingsWeight') }}</dt><dd>{{ allocationPercent(positionValue(item), allocation?.marketValue) }}</dd></div>
                    </dl>
                  </article>
                </div>
                <p v-else class="empty-line">{{ $t('trading.no_positions') }}</p>
              </article>
              <article class="content-card equity-card">
                <div class="section-title-row compact">
                  <h3>{{ $t('live_detail.equityCurve') }}</h3>
                  <strong v-if="equityPoints.length >= 2">{{ money(performanceSummary.latestEquity) }} {{ currency }}</strong>
                </div>
                <div v-if="equityPoints.length >= 2" class="equity-chart">
                  <svg viewBox="0 0 320 132" preserveAspectRatio="none" role="img" :aria-label="$t('live_detail.equityCurve')">
                    <line v-for="y in [18, 50, 82, 114]" :key="y" x1="0" :y1="y" x2="320" :y2="y" class="chart-grid-line" />
                    <polygon :points="equityAreaPoints" class="equity-area" />
                    <polyline :points="equityPolyline" class="equity-line" />
                  </svg>
                  <div class="chart-axis"><span>{{ curveStartLabel }}</span><span>{{ curveEndLabel }}</span></div>
                </div>
                <p v-else-if="equityPoints.length === 1" class="empty-line">
                  {{ $t('live_detail.currentEquity') }} · <strong>{{ money(equityPoints[0].value) }} {{ currency }}</strong>
                  <time v-if="equityPoints[0].time"> · {{ time(equityPoints[0].time) }}</time>
                </p>
                <p v-else class="empty-line">{{ $t('live_detail.noEquity') }}</p>
              </article>
            </section>
          </van-tab>

          <van-tab :title="$t('live_detail.tabTrades')" name="trades">
            <section class="tab-panel">
              <details class="settlement">
                <summary>
                  <span class="section-title-row">
                    <strong>{{ $t('live_detail.tradeSettlement') }} · {{ currency }}</strong>
                    <span>{{ $t('live_detail.recordCount', { count: trades.length }) }} <van-icon name="arrow-down" /></span>
                  </span>
                  <span class="settlement-totals">
                    <span v-for="item in settlementTotals" :key="item.key">{{ item.label }}<strong :class="item.tone">{{ item.value }}</strong></span>
                  </span>
                </summary>
                <p>{{ $t('live_detail.settlementHint') }}</p>
                <dl class="settlement-grid">
                  <div v-for="item in settlementBreakdown" :key="item.key">
                    <dt>{{ item.label }}</dt><dd :class="item.tone">{{ item.value }}</dd>
                    <small v-if="item.hint">{{ item.hint }}</small>
                  </div>
                </dl>
              </details>
              <div v-if="Number(costSummary.pnl_pending_count || 0)" class="inline-warning"><van-icon name="warning-o" />{{ $t('live_detail.settlementPending', { count: costSummary.pnl_pending_count }) }}</div>
              <div v-if="trades.length" class="trade-list">
                <details v-for="(item, index) in pagedTrades" :key="item.id || item.exchange_order_id || `${tradePage}:${index}`" class="record-card trade-row">
                  <summary>
                    <span class="trade-head">
                      <strong>{{ tradeTypeText(item) }} <span v-if="!isAccountAdjustment(item)">{{ item.symbol || strategySymbol }}</span></strong>
                      <time>{{ time(item.created_at) }}</time>
                      <van-icon name="arrow-down" />
                    </span>
                    <span v-if="isAccountAdjustment(item)" class="adjustment-value">{{ $t('live_detail.accountAdjustment') }} {{ signedMoney(tradePnl(item)) }}</span>
                    <span v-else class="trade-values">
                      <span>{{ $t('live_detail.executionPrice') }}<b>{{ number(item.trade_price ?? item.price) }}</b></span>
                      <span>{{ $t('live_detail.quantity') }}<b>{{ number(item.quantity ?? item.amount) }}</b></span>
                      <span>{{ $t('live_detail.systemPnl') }}<b :class="pnlClass(tradePnl(item))">{{ signedMoney(tradePnl(item)) }}</b></span>
                    </span>
                  </summary>
                  <p v-if="isAccountAdjustment(item)" class="account-adjustment-hint">{{ $t('live_detail.accountAdjustmentHint') }}</p>
                  <template v-else>
                    <small v-if="item.symbol_name" class="record-company">{{ item.symbol_name }}</small>
                    <dl>
                      <div><dt>{{ $t('live_detail.referencePrice') }}</dt><dd>{{ number(item.reference_price) }}</dd></div>
                      <div><dt>{{ $t('live_detail.deviation') }}</dt><dd>{{ signedPercent(item.price_deviation_pct) }}</dd></div>
                      <div><dt>{{ $t('live_detail.amount') }}</dt><dd>{{ money(item.value) }}</dd></div>
                      <div><dt>{{ $t('live_detail.exchangePnl') }}</dt><dd :class="pnlClass(exchangePnl(item))">{{ signedMoney(exchangePnl(item)) }}</dd></div>
                      <div><dt>{{ $t('live_detail.commission') }}</dt><dd>{{ tradeFeeText(item) }}</dd></div>
                      <div v-if="tradeReasonText(item)"><dt>{{ $t('live_detail.exitReason') }}</dt><dd>{{ tradeReasonText(item) }}</dd></div>
                    </dl>
                  </template>
                  <div v-if="item.exchange_order_id" class="record-foot"><span>{{ $t('live_detail.executionId') }}</span><code>{{ item.exchange_order_id }}</code></div>
                  <details v-if="item.children && item.children.length > 1" class="fill-details">
                    <summary>{{ $t('live_detail.fillCount', { count: item.children.length }) }} <van-icon name="arrow-down" /></summary>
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
                  <button v-if="!isAccountAdjustment(item)" type="button" class="review-link" @click="openReview(item)">
                    <van-icon name="chat-o" />{{ $t('live_detail.reviewTrade') }}
                  </button>
                </details>
              </div>
              <van-empty v-else :description="$t('trading.no_trades')" />
              <AppPagination v-if="tradePageCount > 1" v-model="tradePage" class="record-pagination" @change="revealTabStart" :total-items="trades.length" :items-per-page="pageSize" :show-page-size="3" force-ellipses />
            </section>
          </van-tab>

          <van-tab v-if="aiDecisionEnabled" :title="$t('live_detail.tabAiDecisions')" name="ai-decisions"><section class="tab-panel"><div v-if="aiDecisions.length" class="record-list"><article v-for="(item, index) in aiDecisions" :key="item.decision_uid || index" class="record-card decision-card"><div class="record-head"><div><span :class="['decision-pill', decisionTone(item)]">{{ decisionText(item) }}</span><strong>{{ tradeActionLabel(item.action) }} · {{ item.symbol || strategySymbol }}</strong></div><time>{{ time(item.created_at) }}</time></div><div class="decision-meta"><span>{{ $t('live_detail.provider') }} · {{ item.provider || '-' }}</span><span v-if="item.model">{{ $t('live_detail.model') }} · {{ item.model }}</span><span>{{ $t('live_detail.confidence') }} · {{ percent(Number(item.confidence || 0) * 100) }}</span><span>{{ Number(item.latency_ms || 0) }} ms</span></div><p>{{ item.reason || '-' }}</p></article></div><van-empty v-else :description="$t('live_detail.noAiDecisions')" /></section></van-tab>

          <van-tab :title="$t('live_detail.tabLogs')" name="logs">
            <section class="tab-panel">
              <div v-if="logs.length" class="log-filter-tabs">
                <button v-for="item in logFilterOptions" :key="item.value" type="button" :class="['log-filter-tab', `level-${item.value}`, { active: logFilter === item.value }]"
                  :aria-pressed="logFilter === item.value" @click="logFilter = item.value"><span>{{ item.label }}</span><em>{{ item.count > 99 ? '99+' : item.count }}</em></button>
              </div>
              <div v-if="filteredLogs.length" class="log-list">
                <component v-for="(item, index) in pagedLogs" :key="item.id || `${logFilter}:${logPage}:${index}`" :is="item.details ? 'details' : 'article'" class="log-card">
                  <component :is="item.details ? 'summary' : 'div'">
                    <span class="log-meta">
                      <span :class="['log-level', `level-${item.level}`]">{{ item.label }}</span>
                      <time>{{ item.time }}<small v-if="item.repeats > 1"> ×{{ item.repeats }}</small></time>
                      <span v-if="item.details" class="log-toggle">{{ $t('live_detail.technicalDetails') }} <van-icon name="arrow-down" /></span>
                    </span>
                    <span class="log-text">{{ item.summary }}</span>
                  </component>
                  <code v-if="item.details">{{ item.details }}</code>
                </component>
              </div>
              <van-empty v-else :description="$t(logs.length ? 'live_detail.noFilteredLogs' : 'trading.no_logs')" />
              <AppPagination v-if="logPageCount > 1" v-model="logPage" class="record-pagination" @change="revealTabStart" :total-items="filteredLogs.length" :items-per-page="pageSize" :show-page-size="3" force-ellipses />
            </section>
          </van-tab>
          <van-tab v-if="isAiInvestment" :title="$t('runTools.planHistory')" name="investment-decisions">
            <InvestmentHistory v-if="activeTab === 'investment-decisions'" :key="strategyId" :strategy-id="strategyId" view="decisions" />
          </van-tab>
          <van-tab v-if="isAiInvestment" :title="$t('runTools.creditHistory')" name="investment-credits">
            <InvestmentHistory v-if="activeTab === 'investment-credits'" :key="strategyId" :strategy-id="strategyId" view="credits" />
          </van-tab>
        </van-tabs>
      </template>

      <van-empty v-else :description="$t('audit.loadFailed')"><van-button @click="load">{{ $t('common.retry') }}</van-button></van-empty>
    </div>
    <InvestmentDeleteSheet
      v-if="deleteTargetId === strategyId && Number(strategy?.id) === strategyId && isAiInvestment && !isRunning && !reviewOpen"
      :key="strategyId"
      :strategy="strategy"
      :account-label="[executionModeText, exchangeName].filter(Boolean).join(' · ')"
      :disabled="isStopping || loading || actionLoading"
      @cancel="deleteTargetId = null"
      @refresh="load"
      @deleted="finishDeletion"
    />
    <van-popup v-model:show="showOwnershipRepair" position="bottom" round teleport="body" class="ownership-sheet">
      <div class="sheet-head"><div><strong>{{ $t('trading.position_ownership_title') }}</strong><small v-if="!ownershipRows.some(canFixPosition)">{{ $t('trading.position_ownership_risk_title') }}</small></div><button type="button" :aria-label="$t('common.close')" @click="showOwnershipRepair = false"><van-icon name="cross" /></button></div>
      <div v-if="!ownershipRows.some(canFixPosition)" class="sheet-warning"><van-icon name="warning-o" /><span>{{ $t('trading.position_ownership_risk_desc') }}</span></div>
      <van-loading v-if="ownershipLoading" class="section-loading" vertical>{{ $t('common.loading') }}</van-loading>
      <van-empty v-else-if="ownershipFailed" :description="$t('trading.position_ownership_load_failed')"><van-button type="primary" @click="loadOwnership()">{{ $t('common.retry') }}</van-button></van-empty>
      <div v-else-if="ownershipRows.length" class="record-list"><article v-for="row in ownershipRows" :key="`${row.symbol}:${row.side}`" class="ownership-card"><div class="record-head"><div><strong>{{ row.symbol }}</strong><small>{{ sideText(row.side) }}</small></div><em v-if="!canFixPosition(row)" :class="{ danger: row.status === 'drift_blocked' }">{{ $t(row.status === 'drift_blocked' ? 'trading.position_ownership_blocked' : 'trading.position_ownership_normal') }}</em></div><dl><div><dt>{{ $t('trading.position_ownership_account') }}</dt><dd>{{ ownershipQty(row.account_qty) }}</dd></div><div><dt>{{ $t('trading.position_ownership_strategy') }}</dt><dd>{{ ownershipQty(row.strategy_qty) }}</dd></div><template v-if="!canFixPosition(row)"><div><dt>{{ $t('trading.position_ownership_protected') }}</dt><dd>{{ ownershipQty(row.protected_qty) }}</dd></div><div><dt>{{ $t('trading.position_ownership_unknown') }}</dt><dd :class="{ loss: ownershipHasUnknown(row) }">{{ ownershipQty(row.unknown_qty) }}</dd></div></template></dl><div class="ownership-actions">
        <van-button v-if="canFixPosition(row)" size="small" type="primary" :loading="ownershipRepairKey === `${row.symbol}:${row.side}:reconcile_external_close`" :disabled="!!ownershipRepairKey || actionLoading" @click="repairOwnership(row, 'reconcile_external_close')">{{ $t('trading.position_fix_action') }}</van-button>
        <template v-else><van-button v-if="Number(row.account_qty) >= Number(row.strategy_qty) && ownership.advanced_coexistence_available && (row.coexistence_mode !== 'advanced' || ownershipHasUnknown(row))" size="small" type="warning" plain :loading="ownershipRepairKey === `${row.symbol}:${row.side}:protect_manual`" @click="repairOwnership(row, 'protect_manual')">{{ $t('trading.position_ownership_protect') }}</van-button><van-button v-else-if="row.coexistence_mode === 'advanced'" size="small" plain :loading="ownershipRepairKey === `${row.symbol}:${row.side}:strict_mode`" @click="repairOwnership(row, 'strict_mode')">{{ $t('trading.position_ownership_use_strict') }}</van-button><van-button size="small" type="primary" plain :loading="ownershipRepairKey === `${row.symbol}:${row.side}:recheck`" @click="repairOwnership(row, 'recheck')">{{ $t('trading.position_ownership_recheck') }}</van-button></template></div></article></div><van-empty v-else :description="$t('trading.no_positions')" />
    </van-popup>
  </div>
</template>

<script>
import AppPagination from '@/components/AppPagination.vue'
import RunShare from '@/components/run-tools/RunShare.vue'
import { isPaperRun, paperAccounts } from '@/components/run-tools/client'
import { strategyCurrency, strategyTotalPnl } from '@/utils/strategyDisplay'
import InvestmentHealth from '@/components/run-tools/InvestmentHealth.vue'
import InvestmentSettings from '@/components/run-tools/InvestmentSettings.vue'
import InvestmentHistory from '@/components/run-tools/InvestmentHistory.vue'
import InvestmentDeleteSheet from '@/components/run-tools/InvestmentDeleteSheet.vue'
import { portfolioAllocation, allocationPercent } from '@/components/run-tools/portfolioAllocation.mjs'
import { showConfirmDialog, showToast } from 'vant'
import { strategyApi } from '@/api'
import { runtimeNotice } from '@/utils/runtimeNotice'
import { strategyStopPending, waitForStrategyCommand } from '@/utils/strategyCommandPolling'
import { strategyStopFeedback } from '@/utils/strategyStopFeedback'
import { strategyExecutions } from '@/utils/strategyTrades'
import { translateStrategyRuntimeMessage } from '@/utils/strategyLogs'

const EXIT_TYPES = ['close_long', 'close_short', 'reduce_long', 'reduce_short', 'sell', 'close', 'liquidation']

export default {
  components: { AppPagination, RunShare, InvestmentSettings, InvestmentHealth, InvestmentHistory, InvestmentDeleteSheet },
  name: 'StrategyDetail',
  data() {
    return {
      strategy: null,
      paperAccountIds: null,
      positions: [],
      trades: [],
      tradeStats: null,
      ledgerFailed: false,
      tradePage: 1,
      logs: [],
      logFilter: 'all',
      logPage: 1,
      pageSize: 10,
      performance: {},
      costSummary: {},
      aiDecisions: [],
      gridOrders: [],
      gridOrderSummary: {},
      ownership: { items: [], status: 'ok', advanced_coexistence_available: false },
      activeTab: 'overview',
      reviewTrade: null,
      loading: false,
      detailFailed: false,
      exposureReady: false,
      actionLoading: false,
      deleteTargetId: null,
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
    externalCloseRow() {
      const rows = this.ownershipRows.filter(this.canFixPosition)
      return rows.length === 1 ? rows[0] : null
    },
    reviewOpen() { return this.$route.name === 'StrategyReview' },
    runtimeHealth() { return this.strategy?.runtime_health && typeof this.strategy.runtime_health === 'object' ? this.strategy.runtime_health : {} },
    isRunning() { return String(this.strategy?.status || '').toLowerCase() === 'running' },
    isStopping() {
      return strategyStopPending(this.strategy) ||
        Array.from(this.stopCommandTrackers).some(key => key.startsWith(`${this.strategyId}:`))
    },
    statusText() {
      const notice = runtimeNotice(this.strategy)
      if (!this.isStopping && notice.label) return this.$t(notice.label)
      const key = 'trading.' + (this.isStopping ? 'stopping' : this.strategy?.status || 'stopped')
      const value = this.$t(key)
      return value === key ? String(this.strategy?.status || '-') : value
    },
    statusTone() { return this.needsAttention ? 'attention' : this.isRunning ? 'running' : 'stopped' },
    healthState() { if (this.runtimeHealth.position_drift_blocked || Number(this.runtimeHealth.position_drift_count || 0) > 0) return 'degraded'; return String(this.runtimeHealth.health || (this.isRunning ? 'unknown' : 'inactive')).toLowerCase() },
    healthText() { return this.$t(`live_detail.${['healthy', 'degraded', 'stale', 'offline', 'inactive'].includes(this.healthState) ? this.healthState : 'unknown'}`) },
    healthTone() { return `health-${this.healthState}` },
    runtimeErrorText() {
      const notice = runtimeNotice(this.strategy)
      if (!this.isStopping && notice.message) return this.$t(notice.message)
      if (this.runtimeHealth.trade_block) return this.$t(this.runtimeHealth.trade_block)
      if (this.runtimeHealth.delayed_orders) return this.$t('runTools.delayedNotice')
      const message = this.strategy?.error_message || this.runtimeHealth.last_error || ''
      return message ? translateStrategyRuntimeMessage(message, (key, params) => this.$t(key, params), this.runtimeHealth.exchange_error) : ''
    },
    needsAttention() { return Boolean(this.runtimeErrorText) || ['degraded', 'stale', 'offline'].includes(this.healthState) || Number(this.runtimeHealth.failed_orders || 0) > 0 || Boolean(this.runtimeHealth.position_drift_blocked) },
    runtimeLatency() { const value = this.runtimeHealth.latency_ms ?? this.runtimeHealth.loop_latency_ms; return Number.isFinite(Number(value)) ? Number(value) : '-' },
    pendingCount() { return Number(this.runtimeHealth.pending_orders || 0) },
    pendingLabel() { return this.$t(this.isLiveStrategy ? 'live_detail.pendingOrders' : 'live_detail.pendingSignals') },
    lastActivity() { return this.runtimeHealth.last_heartbeat_at || this.strategy?.trading_config?.last_execution_time || this.strategy?.trading_config?.last_signal_time || this.strategy?.updated_at || this.strategy?.created_at },
    executionMode() { return this.strategy?.execution_mode === 'live' ? 'live' : 'signal' },
    executionModeText() {
      const paper = isPaperRun(this.strategy, this.paperAccountIds)
      if (paper == null) return '—'
      if (paper) return this.$t('runTools.paper')
      return this.$t(`indicator_bot.execution_mode_${this.executionMode}`)
    },
    isLiveStrategy() { return this.executionMode === 'live' },
    strategySymbol() { return String(this.strategy?.symbol || this.strategy?.trading_config?.symbol || '-') },
    exchangeId() { return String(this.strategy?.exchange_config?.exchange_id || this.strategy?.trading_config?.exchange_id || '').toLowerCase() },
    exchangeName() { const labels = { binance: 'Binance', okx: 'OKX', bybit: 'Bybit', gate: 'Gate.io', bitget: 'Bitget', htx: 'HTX', huobi: 'HTX', alpaca: 'Alpaca' }; return labels[this.exchangeId] || (this.exchangeId ? this.exchangeId.toUpperCase() : '') },
    leverage() { const value = Number(this.strategy?.trading_config?.leverage ?? this.strategy?.leverage ?? 1); return Number.isFinite(value) && value > 0 ? value : 1 },
    marketType() { return String(this.strategy?.trading_config?.market_type || this.strategy?.market_type || 'spot').toLowerCase() },
    marketTypeText() { return this.$t(this.marketType === 'spot' ? 'live_detail.spot' : 'live_detail.perpetual') },
    currency() { return strategyCurrency(this.strategy) || '—' },
    financialSuffix() { return this.isLiveStrategy ? this.currency : this.$t('live_detail.virtualAccount') },
    financialContext() { return this.$t(this.isLiveStrategy ? 'live_detail.netPnlBasis' : 'live_detail.virtualBasis') },
    todayPnl() { return this.finite(this.strategy?.today_pnl) },
    executionTrades() { return strategyExecutions(this.trades) },
    performanceSummary() {
      const capital = this.finite(this.strategy?.initial_capital ?? this.strategy?.trading_config?.initial_capital)
      const lastCurve = this.equityPoints.length ? this.equityPoints[this.equityPoints.length - 1].value : null
      const equity = this.finite(this.performance.latest_equity) ?? lastCurve
      const netPnl = equity != null && capital != null ? equity - capital : strategyTotalPnl(this.strategy)
      const latestEquity = equity ?? (capital != null && netPnl != null ? capital + netPnl : null)
      const totalReturnPct = this.finite(this.performance.total_return_pct) ??
        (capital > 0 && netPnl != null ? netPnl / capital * 100 : null)
      const maxDrawdownPct = this.finite(this.performance.max_drawdown_pct) ??
        (this.equityPoints.length >= 2 ? this.curveMaxDrawdown : null)
      const { completedTrades, wins } = this.settlementCounts()
      return {
        capital, latestEquity, netPnl, totalReturnPct, maxDrawdownPct,
        winRate: completedTrades ? wins / completedTrades * 100 : 0,
        wins, completedTrades, grossExposure: this.finite(this.runtimeHealth.gross_exposure)
      }
    },
    equityPoints() {
      const curve = this.performance.equity_curve
      return (Array.isArray(curve) ? curve : []).map(item => ({
        value: this.finite(item?.equity ?? item?.value), time: item?.timestamp || item?.time || item?.created_at
      })).filter(item => item.value != null)
    },
    curveMaxDrawdown() { let peak = this.equityPoints[0]?.value || 0; let max = 0; this.equityPoints.forEach(({ value }) => { peak = Math.max(peak, value); if (peak > 0) max = Math.max(max, (peak - value) / peak * 100) }); return max },
    chartCoordinates() { const values = this.equityPoints.map(item => item.value); if (values.length < 2) return []; const min = Math.min(...values); const max = Math.max(...values); const range = max - min || 1; return values.map((value, index) => ({ x: index / (values.length - 1) * 320, y: 116 - (value - min) / range * 96 })) },
    equityPolyline() { return this.chartCoordinates.map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ') },
    equityAreaPoints() { return this.chartCoordinates.length ? `0,126 ${this.equityPolyline} 320,126` : '' },
    curveStartLabel() { return this.shortTime(this.equityPoints[0]?.time) }, curveEndLabel() { return this.shortTime(this.equityPoints[this.equityPoints.length - 1]?.time) },
    isGridStrategy() { const config = this.strategy?.trading_config || {}; const type = String(this.strategy?.resolved_bot_type || this.strategy?.bot_type || config.bot_type || config.executor_type || '').toLowerCase().replace(/-/g, '_'); const params = config.bot_params && typeof config.bot_params === 'object' ? config.bot_params : {}; const keys = Object.keys(params).map(key => key.toLowerCase().replace(/_/g, '')); return type === 'grid' || ['gridcount', 'lowerprice', 'upperprice'].every(key => keys.includes(key)) || String(this.strategy?.template_key || config.template_key || '').toLowerCase().includes('robot_v2_grid') || String(this.runtimeHealth.trigger_mode || '').toLowerCase() === 'exchange_resting_orders' },
    isAiInvestment() { return Boolean(this.strategy?.trading_config?.ai_investment) },
    allocation() {
      if (!this.isAiInvestment || !this.exposureReady) return null
      return portfolioAllocation(this.performanceSummary.latestEquity, this.positions)
    },
    aiDecisionEnabled() {
      const enabled = this.strategy?.trading_config?.ai_decision_filter
      return !this.isAiInvestment && /^(true|1|yes|on)$/i.test(String(enabled).trim())
    },
    hasOpenExposure() { return this.positions.length > 0 || this.pendingCount > 0 },
    hasRetainedLivePosition() {
      if (this.isRunning || !this.isLiveStrategy) return false
      return this.positions.some(position => !this.ownershipRows.some(row =>
        this.canFixPosition(row) && Number(row.account_qty) === 0 &&
        position.symbol === row.symbol && position.side === row.side
      ))
    },
    hasRetainedVirtualPosition() { return !this.isRunning && !this.isLiveStrategy && Math.abs(this.performanceSummary.grossExposure) > 1e-8 }, hasUnmanagedPosition() { return !this.isRunning && this.positions.length > 0 },
    logFilterOptions() { return ['all', 'trade', 'signal', 'warning', 'error'].map(value => ({ value, label: this.$t(`live_detail.log${value.replace(/^./, letter => letter.toUpperCase())}`), count: value === 'all' ? this.logs.length : this.logs.filter(item => this.normalizeLogLevel(item) === value).length })) },
    filteredLogs() { return this.logFilter === 'all' ? this.logs : this.logs.filter(item => this.normalizeLogLevel(item) === this.logFilter) },
    tradePageCount() { return Math.max(1, Math.ceil(this.trades.length / this.pageSize)) },
    pagedTrades() { const start = (this.tradePage - 1) * this.pageSize; return this.trades.slice(start, start + this.pageSize) },
    logPageCount() { return Math.max(1, Math.ceil(this.filteredLogs.length / this.pageSize)) },
    pagedLogs() {
      const start = (this.logPage - 1) * this.pageSize
      return this.filteredLogs.slice(start, start + this.pageSize).map(item => {
        const raw = this.rawLogText(item)
        const summary = this.logSummary(item)
        return {
          id: item?.id, repeats: item?.repeat_count, time: this.time(item?.last_seen_at || item?.created_at || item?.timestamp),
          level: this.normalizeLogLevel(item), label: this.logLevelText(item),
          summary, details: summary !== raw ? raw : ''
        }
      })
    },
    ownershipRows() { return Array.isArray(this.ownership?.items) ? this.ownership.items : [] }, hasOwnershipDrift() { return this.ownership?.status === 'drift_blocked' || this.ownershipRows.some(row => row.status === 'drift_blocked') },
    settlementItems() { const s = this.costSummary || {}; const items = [{ key: 'gross', label: this.$t('live_detail.grossRealized'), value: this.signedMoney(s.gross_realized_pnl), tone: this.pnlClass(s.gross_realized_pnl) }, { key: 'open', label: this.$t('live_detail.openingCommission'), value: this.expense(s.opening_commission), tone: this.pnlClass(-Number(s.opening_commission || 0)) }, { key: 'close', label: this.$t('live_detail.closingCommission'), value: this.expense(s.closing_commission), tone: this.pnlClass(-Number(s.closing_commission || 0)) }]; const broker = [{ key: 'regulatory', label: this.$t('live_detail.regulatoryFees'), raw: s.regulatory_payment }, { key: 'adr', label: this.$t('live_detail.adrFees'), raw: s.adr_payment }, { key: 'marginInterest', label: this.$t('live_detail.marginInterest'), raw: s.margin_interest_payment }, { key: 'brokerOther', label: this.$t('live_detail.otherBrokerFees'), raw: s.other_broker_payment }]; if (s.broker_activity_applicable || broker.some(item => Math.abs(Number(item.raw || 0)) > 0)) broker.forEach(item => items.push({ ...item, value: this.signedMoney(item.raw), tone: this.pnlClass(item.raw) })); if (s.slippage_cost != null) items.push({ key: 'slippage', label: this.$t('live_detail.slippageCost'), value: this.expense(s.slippage_cost), tone: this.pnlClass(-Number(s.slippage_cost || 0)) }); items.push({ key: 'funding', label: this.$t('live_detail.fundingPayment'), value: this.signedMoney(s.funding_payment), tone: this.pnlClass(s.funding_payment) }, ...(this.finite(s.account_adjustment) != null && Number(s.account_adjustment) !== 0 ? [{ key: 'adjustment', label: this.$t('live_detail.accountAdjustment'), value: this.signedMoney(s.account_adjustment), tone: '', hint: this.$t('live_detail.accountAdjustmentHint') }] : []), { key: 'net', label: this.$t('live_detail.netRealized'), value: this.signedMoney(s.net_realized_pnl), tone: this.pnlClass(s.net_realized_pnl) }); return items },
    settlementTotals() { return this.settlementItems.filter(item => ['gross', 'net'].includes(item.key)) },
    settlementBreakdown() { return this.settlementItems.filter(item => !['gross', 'net'].includes(item.key)) }
  },
  watch: {
    reviewOpen(open) {
      if (open) {
        this.deleteTargetId = null
        clearTimeout(this.runtimeTimer)
        this.stopGridOrderPolling()
      } else {
        this.reviewTrade = null
        if (!this.strategy) this.load()
        else this.syncVisibility()
      }
    },
    activeTab() { return this.syncGridOrderPolling() },
    isRunning(running) { if (running) this.deleteTargetId = null },
    strategyId() { this.deleteTargetId = null; this.stopGridOrderPolling(); this.gridOrders = []; this.gridOrderSummary = {}; this.gridOrdersFailed = false; return this.syncGridOrderPolling() },
    logFilter() { this.logPage = 1 }
  },
  mounted() {
    paperAccounts().then(ids => { this.paperAccountIds = ids })
    this.componentActive = true
    document.addEventListener('visibilitychange', this.syncVisibility)
    if (!this.reviewOpen) this.load()
  },
  beforeUnmount() {
    this.componentActive = false
    clearTimeout(this.runtimeTimer)
    this.stopGridOrderPolling()
    document.removeEventListener('visibilitychange', this.syncVisibility)
    this.stopCommandTrackers.clear()
  },
  methods: {
    allocationPercent(value, total) { return allocationPercent(value, total) },
    openReview(item) {
      this.reviewTrade = item ? {
        timestamp: this.timestamp(item.created_at),
        time: this.time(item.created_at), symbol: item.symbol || this.strategySymbol,
        action: this.tradeTypeText(item), price: this.number(item.trade_price ?? item.price),
        quantity: this.number(item.quantity ?? item.amount)
      } : null
      this.$router.push({ name: 'StrategyReview', params: { id: this.strategyId } })
    },
    closeReview() {
      const back = this.$router.options.history.state.back
      const detail = { name: 'StrategyDetail', params: { id: this.strategyId } }
      if (back && this.$router.resolve(back).path === this.$router.resolve(detail).path) this.$router.back()
      else this.$router.replace(detail)
    },
    syncVisibility() {
      void this.syncGridOrderPolling()
      clearTimeout(this.runtimeTimer)
      if (!document.hidden && this.strategy) return this.checkRuntime()
    },
    scheduleRuntimeCheck() {
      clearTimeout(this.runtimeTimer)
      if (this.componentActive && !this.reviewOpen && !document.hidden && this.strategy) {
        this.runtimeTimer = setTimeout(() => this.checkRuntime(), 15000)
      }
    },
    async checkRuntime() {
      if (this.runtimeChecking || this.reviewOpen || !this.componentActive || document.hidden) return
      const id = this.strategyId
      const previous = this.strategy
      const current = () => this.componentActive && !this.reviewOpen && !document.hidden && this.strategyId === id &&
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
      this.$refs.detailScroll?.scrollTo({ top: 0 })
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
    async loadPerformance() {
      const { data } = await strategyApi.getPerformance(this.strategyId)
      if (Array.isArray(data?.equity_curve)) return data
      // Older backends may return only summary metrics.
      const curve = await strategyApi.getEquityCurve(this.strategyId)
      return { ...data, equity_curve: curve.data }
    },
    async load() {
      if (this.loading) return
      const id = this.strategyId
      const mode = this.strategy?.execution_mode
      this.loading = true
      this.exposureReady = false
      this.detailFailed = false
      try {
        const [detail, positions, ledger, logs, performance, decisions] = await Promise.allSettled([
          strategyApi.getDetail(this.strategyId),
          strategyApi.getPositions(this.strategyId),
          strategyApi.getTradeLedger(this.strategyId, 100, { group_by: 'order' }),
          strategyApi.getLogs(this.strategyId, 1000),
          this.loadPerformance(),
          strategyApi.getAiDecisions(this.strategyId)
        ])
        if (id !== this.strategyId) return
        this.exposureReady = detail.status === 'fulfilled' && positions.status === 'fulfilled'
        this.detailFailed = [detail, positions, ledger, logs, performance].some(result => result.status === 'rejected')
        this.runtimeCheckFailed = detail.status !== 'fulfilled' || !detail.value.data?.status
        if (detail.status === 'fulfilled') this.strategy = detail.value.data
        this.positions = positions.status === 'fulfilled' ? this.managedPositions(positions.value.data) : []
        this.ledgerFailed = ledger.status === 'rejected'
        const ledgerData = ledger.status === 'fulfilled' ? ledger.value.data || {} : {}
        this.trades = ledgerData.items || []
        this.tradeStats = ledgerData.trade_stats ?? null
        this.tradePage = Math.min(this.tradePage, Math.max(1, Math.ceil(this.trades.length / this.pageSize)))
        this.costSummary = ledgerData.cost_summary || {}
        this.logs = logs.status === 'fulfilled' ? logs.value.data || [] : []
        this.logPage = Math.min(this.logPage, Math.max(1, Math.ceil(this.filteredLogs.length / this.pageSize)))
        if (performance.status === 'fulfilled') this.performance = performance.value
        else if (mode !== this.strategy?.execution_mode) this.performance = {}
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
    canPollGridOrders() { return this.componentActive && !this.reviewOpen && this.isGridStrategy && this.activeTab === 'grid-orders' && !document.hidden },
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
    managedPositions(rows) {
      return (rows || []).filter(row => !(this.isLiveStrategy && row.market_type === 'spot' && row.position_state === 'exit_residual'))
    },
    canFixPosition(row) {
      return this.isLiveStrategy && !this.isRunning && !this.isStopping && this.strategyId > 0 && Number(row.reconcile_strategy_id) === this.strategyId
    },
    async repairOwnership(row, action) {
      const key = `${row.symbol}:${row.side}:${action}`
      if (this.ownershipRepairKey || this.ownershipLoading || this.ownershipFailed) return
      const id = this.strategyId
      const external = action === 'reconcile_external_close'
      if (external && (!this.canFixPosition(row) || this.loading || this.actionLoading)) return
      if (!external && action !== 'recheck') {
        const protect = action === 'protect_manual'
        const confirmed = await this.confirmStrategyAction(
          protect ? 'trading.position_ownership_protect_confirm_title' : 'trading.position_ownership_strict_confirm_title',
          protect ? 'trading.position_ownership_protect_confirm' : 'trading.position_ownership_strict_confirm'
        )
        if (!confirmed || this.ownershipRepairKey) return
      }
      this.ownershipRepairKey = key
      try {
        const response = await strategyApi.repairPositionOwnership({ id, symbol: row.symbol, side: row.side, action })
        if (!this.componentActive || id !== this.strategyId) return
        if (external) {
          const result = response?.data || {}
          if (!['adjusted', 'reconciled'].includes(result.status)) {
            const reason = ['balance', 'orders'].includes(result.reason) ? result.reason : 'retry'
            showToast(this.$t(`trading.position_fix_${reason}`))
            return
          }
          this.showOwnershipRepair = false
          showToast({ message: this.$t(result.status === 'adjusted' ? 'trading.position_fix_adjusted' : 'trading.position_fix_fixed'), type: 'success' })
          await this.load()
          return
        }
        showToast({ message: this.$t('trading.position_ownership_repair_success'), type: 'success' })
        const [positions] = await Promise.all([strategyApi.getPositions(id), this.loadOwnership(false)])
        this.positions = this.managedPositions(positions?.data)
      } catch {
        if (external) {
          if (this.componentActive && id === this.strategyId) showToast(this.$t('trading.position_fix_retry'))
          return
        }
        showToast({ message: this.$t('trading.position_ownership_repair_failed'), type: 'fail' })
      } finally {
        this.ownershipRepairKey = ''
      }
    },
    finite(value) { if (value == null || value === '' || !Number.isFinite(Number(value))) return null; return Number(value) },
    number(value, digits = 8) { const amount = this.finite(value); return amount == null ? '-' : amount.toLocaleString(undefined, { maximumFractionDigits: digits }) },
    money(value) { const amount = this.finite(value); return amount == null ? '—' : amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    signedMoney(value) { const amount = this.finite(value); return amount == null ? '—' : `${amount > 0 ? '+' : ''}${this.money(amount)}` },
    expense(value) { const amount = this.finite(value); return amount == null ? '—' : this.signedMoney(amount === 0 ? 0 : -Math.abs(amount)) },
    percent(value) { const amount = this.finite(value); return amount == null ? '—' : `${Math.abs(amount).toFixed(2)}%` },
    signedPercent(value) { const amount = this.finite(value); return amount == null ? '—' : `${amount > 0 ? '+' : ''}${amount.toFixed(2)}%` },
    pnlClass(value) { const amount = Number(value || 0); return amount > 0 ? 'profit' : amount < 0 ? 'loss' : '' },
    timestamp(value) {
      if (!value) return null
      const numeric = /^\d+(?:\.\d+)?$/.test(String(value)) ? Number(value) : null
      const timestamp = new Date(numeric != null ? numeric * (numeric < 1e12 ? 1000 : 1) : value).getTime()
      return Number.isFinite(timestamp) ? timestamp : null
    },
    time(value) {
      const timestamp = this.timestamp(value)
      return timestamp == null ? String(value || '') : new Date(timestamp).toLocaleString()
    },
    shortTime(value) {
      const timestamp = this.timestamp(value)
      return timestamp == null ? '' : new Date(timestamp).toLocaleString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    },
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
    finishDeletion(id) {
      if (!this.componentActive || id !== this.strategyId) return
      this.deleteTargetId = null
      showToast({ message: this.$t('trading.delete_success'), type: 'success' })
      this.$router.replace('/trading')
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
        const id = this.strategyId
        await strategyApi.delete(id)
        this.finishDeletion(id)
      } finally {
        this.actionLoading = false
      }
    }
  }
}
</script>

<style scoped src="./running-detail.css"></style>
