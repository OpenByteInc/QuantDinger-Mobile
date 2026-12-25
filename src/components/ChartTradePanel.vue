<template>
  <section class="trade-terminal" :class="{ 'stock-market': isStockMarket, unavailable: !isCrypto && !isStockMarket && market !== 'Futures' }">
    <van-loading v-if="isCrypto && !initialized && !dataError" />
    <template v-else-if="isCrypto">
      <header class="terminal-head">
        <strong>{{ $t('chart_trade.title') }}</strong>
        <button type="button" class="account-link" :disabled="submitting" @click="openCredentialPicker">
          <ExchangeLogo :exchange="selectedCredential?.exchange_id || ''" :size="24"/>
          <span>{{ selectedCredential ? selectedCredentialLabel : $t('chart_trade.select_account') }}</span><van-icon name="arrow"/>
        </button>
      </header>
      <AccountSyncStatus v-if="selectedCredentialId && initialized" :updated-at="positionSyncedAt" :loading="refreshing" :failed="Boolean(dataError)" />
      <div class="inline-ticket">
        <p v-if="orderError || dataError || entryHint" ref="orderNotice" class="data-error" role="alert">{{ orderError || dataError || entryHint }}</p>
        <div class="ticket-mode">
          <div class="product-tabs">
            <button :class="{active:marketType==='spot'}" :aria-pressed="marketType==='spot'" :disabled="selectedCredential?.market_scope==='swap' || submitting" @click="setMarketType('spot')">{{ $t('chart_trade.spot') }}</button>
            <button :class="{active:marketType==='swap'}" :aria-pressed="marketType==='swap'" :disabled="selectedCredential?.market_scope==='spot' || submitting" @click="setMarketType('swap')">{{ $t('chart_trade.swap') }}</button>
          </div>
          <TradeOptionPicker v-if="marketType==='swap'" v-model="form.margin_mode" class="margin-option" align="end" :label="$t('chart_workspace.marginMode')" :disabled="submitting" :options="[{value:'cross',label:$t('chart_trade.cross')},{value:'isolated',label:$t('chart_trade.isolated')}]"/>
          <label v-if="marketType==='swap'" class="compact-leverage"><input v-model="form.leverage" :disabled="submitting" type="number" min="1" max="125" inputmode="numeric" :aria-label="$t('chart_trade.leverage')"/><b>x</b></label>
        </div>
        <div class="ticket-workspace" :class="{'without-depth':!selectedCredential}">
        <div ref="orderForm" class="ticket-form" tabindex="-1">
          <div class="direction-tabs" :aria-label="$t('chart_workspace.direction')">
            <button v-for="side in ['buy','sell']" :key="side" type="button" :class="[side,{active:activeOrderSide===side}]" :aria-pressed="activeOrderSide===side" :disabled="submitting" @click="activeOrderSide=side">{{ $t(side==='buy'?(marketType==='swap'?'chart_trade.buy_long':'chart_trade.buy'):(marketType==='swap'?'chart_trade.sell_short':'chart_trade.sell')) }}</button>
          </div>
        <TradeOptionPicker v-model="form.order_type" class="order-type-field" :label="$t('chart_workspace.orderType')" :disabled="submitting" :options="[{value:'market',label:$t('chart_trade.order_market')},{value:'limit',label:$t('chart_trade.order_limit')}]"/>
        <label v-if="form.order_type==='limit'" class="ticket-field">
          <span>{{ $t('chart_trade.price') }}</span><div><input v-model="form.price" :disabled="submitting" inputmode="decimal" type="number" min="0"/><b>{{ quoteAsset }}</b></div>
        </label>
        <div v-else class="market-price-row"><span>{{ $t('chart_trade.live_price') }}</span><b>{{ formatPrice(livePrice) }} <small>{{ quoteAsset }}</small></b></div>

        <label v-if="marketType==='swap'" class="ticket-field"><span>{{ $t('chart_trade.margin_amount') }}</span><div><input v-model="form.amount" :disabled="submitting" inputmode="decimal" type="number" min="0"/><b>{{ quoteAsset }}</b></div></label>
        <div v-if="marketType==='swap'" class="amount-presets"><button v-for="pct in [25,50,75,100]" :key="pct" :disabled="submitting || !balanceReady || activeBalanceAvailable<=0" @click="setAmountByPercent(pct)">{{ pct }}%</button></div>
        <div class="ticket-balance"><span>{{ $t('chart_trade.available') }}</span><strong>{{ balanceReady ? formatNumber(activeBalanceAvailable) : '—' }} <small>{{ quoteAsset }}</small></strong></div>
        <p v-if="marketType==='swap'" class="notional-line">{{ $t('chart_trade.notional',{amount:formatNumber(estimatedNotional)}) }}</p>
        <div v-if="marketType==='swap'" class="ticket-options"><van-checkbox v-model="riskEnabled" :disabled="submitting" icon-size="17px">{{ $t('chart_trade.risk_orders') }}</van-checkbox></div>
        <div v-if="riskEnabled && marketType==='swap'" class="risk-grid">
          <label class="ticket-field"><span>{{ $t('chart_trade.take_profit') }}</span><div><input v-model="form.tp_price" :disabled="submitting" type="number" min="0" inputmode="decimal"/><b>{{ quoteAsset }}</b></div></label>
          <label class="ticket-field"><span>{{ $t('chart_trade.stop_loss') }}</span><div><input v-model="form.sl_price" :disabled="submitting" type="number" min="0" inputmode="decimal"/><b>{{ quoteAsset }}</b></div></label>
        </div>
        <div v-if="riskEnabled && protectionCapabilities.trailing" class="risk-grid">
          <label class="ticket-field"><span>{{ $t('quickTrade.protection.trailingPercent') }}</span><div><input v-model="form.trailingPercent" :disabled="submitting" type="number" min="0" :max="protectionCapabilities.maxTrailing" step="0.1" inputmode="decimal"/><b>%</b></div></label>
          <label v-if="protectionCapabilities.activation" class="ticket-field"><span>{{ $t('quickTrade.protection.activationPercent') }}</span><div><input v-model="form.trailingActivationPercent" :disabled="submitting" type="number" min="0" max="99" step="0.1" inputmode="decimal"/><b>%</b></div></label>
        </div>
        <div class="direct-orders">
          <div v-for="side in [activeOrderSide]" :key="side" class="direct-order">
            <div v-if="marketType==='spot'" class="quantity-basis">
              <button v-for="mode in ['quantity','amount']" :key="mode" type="button" :class="{active:spotInputMode(side)===mode}" :aria-pressed="spotInputMode(side)===mode" :disabled="submitting" @click="setSpotInputMode(side,mode)">{{ $t(mode==='quantity'?'chart_trade.by_quantity':'chart_trade.by_amount') }}</button>
            </div>
            <label v-if="marketType==='spot'" class="ticket-field side-amount">
              <span>{{ $t(spotInputLabel(side)) }}</span>
              <div><input :value="spotInputValue(side)" :disabled="submitting" inputmode="decimal" type="number" min="0" @input="setSpotInputValue(side,$event.target.value)"/><b>{{ spotInputUnit(side) }}</b></div>
            </label>
            <div class="side-balance"><span>{{ $t(side==='buy'?'chart_trade.can_buy':'chart_trade.can_sell') }}</span><strong v-if="balanceReady&&marketType==='spot'">{{ spotInputMode(side)==='quantity' ? formatQuantity(availableForSide(side)) : formatNumber(availableForSide(side)) }} <small>{{ spotInputUnit(side) }}</small></strong><strong v-else>{{ balanceReady ? formatNumber(maxNotional(side)) : '—' }} <small>{{ quoteAsset }}</small></strong></div>
            <div v-if="marketType==='spot'" class="amount-presets"><button v-for="pct in [25,50,75,100]" :key="pct" :disabled="submitting || !balanceReady || availableForSide(side)<=0" @click="setAmountByPercent(pct,side)">{{ pct }}%</button></div>
            <div class="submit-row single"><button :class="side" :disabled="!canSubmitSide(side)" @click="submitOrder(side)">{{ $t(side==='buy'?(marketType==='swap'?'chart_trade.buy_long':'chart_trade.buy'):(marketType==='swap'?'chart_trade.sell_short':'chart_trade.sell')) }}<small v-if="marketType==='swap'">{{ form.leverage }}x</small></button></div>
          </div>
        </div>
        </div>
        <section v-if="selectedCredential" class="liquidity-snapshot" :data-transport="orderBookUsingRestFallback ? 'rest' : (orderBookStreamStatus === 'live' ? 'websocket' : orderBookStreamStatus)" :aria-label="$t('chart_trade.liquidity_title')">
          <header>
            <div><i class="liquidity-status" :class="{ stale: orderBookError, fallback: orderBookUsingRestFallback, connecting: orderBookStreamStatus === 'connecting' || orderBookStreamStatus === 'reconnecting' }"></i><strong>{{ $t('chart_trade.liquidity_title') }}</strong></div>
            <button v-if="orderBookError || orderBookUsingRestFallback" type="button" :disabled="orderBookLoading" :aria-label="$t('common.refresh')" @click="refreshOrderBook"><van-icon name="replay" :class="{ spinning: orderBookLoading }" /></button>
          </header>
          <div v-if="orderBook" class="liquidity-body">
            <div class="depth-mid"><strong>{{ formatPrice(orderBook?.mid || livePrice) }}</strong><span>{{ $t('chart_trade.spread') }} {{ formatSpread(orderBookSpreadBps) }}</span></div>
            <div class="depth-columns">
              <section class="depth-side bids">
                <header><b>{{ $t('chart_trade.buy') }}</b><span>{{ $t('chart_trade.depth_price') }} · {{ $t('chart_trade.depth_size') }}</span></header>
                <div v-for="row in orderBookBidRows" :key="`bid-${row.price}`" class="depth-row bid">
                  <i :style="{width:`${row.depthPercent}%`}"></i><span>{{ formatDepthValue(row.size) }}</span><b>{{ formatPrice(row.price) }}</b>
                </div>
              </section>
              <section class="depth-side asks">
                <header><b>{{ $t('chart_trade.sell') }}</b><span>{{ $t('chart_trade.depth_price') }} · {{ $t('chart_trade.depth_size') }}</span></header>
                <div v-for="row in orderBookAskRows" :key="`ask-${row.price}`" class="depth-row ask">
                  <i :style="{width:`${row.depthPercent}%`}"></i><b>{{ formatPrice(row.price) }}</b><span>{{ formatDepthValue(row.size) }}</span>
                </div>
              </section>
            </div>
            <div class="liquidity-pressure" role="progressbar" :aria-label="$t('chart_trade.buy_pressure', { value: Math.round(orderBookBidShare) })" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(orderBookBidShare)">
              <i :style="{ width: `${orderBookBidShare}%` }"></i><b :class="orderBookBidShare >= 50 ? 'is-bid' : 'is-ask'" :style="{ left: `clamp(7px, ${orderBookBidShare}%, calc(100% - 7px))` }"></b>
            </div>
            <p><span>{{ $t('chart_trade.buy_pressure', { value: Math.round(orderBookBidShare) }) }}</span><span>{{ $t('chart_trade.sell_pressure', { value: Math.round(100 - orderBookBidShare) }) }}</span></p>
          </div>
          <p v-else-if="orderBookError" class="liquidity-state">{{ $t('chart_trade.liquidity_unavailable') }}</p>
          <p v-else class="liquidity-state">{{ $t('chart_trade.liquidity_loading') }}</p>
        </section>
        </div>
        <p v-if="!selectedCredential" class="ticket-notice">{{ $t('chart_trade.select_account') }}</p>
        <p v-else-if="environmentKey === 'credentials.environment_live'" class="ticket-notice">{{ $t('chart_trade.live_warning') }}</p>
        <p v-else class="ticket-notice">{{ $t('chart_trade.practice_warning', { environment: $t(environmentKey) }) }}</p>
      </div>
      <div class="inline-activity">
        <nav class="activity-tabs"><button v-for="item in panelTabs" :key="item.value" :class="{active:activeTab===item.value}" @click="activeTab=item.value">{{ item.label }}<small v-if="item.value==='positions'">{{ positions.length }}</small><small v-if="item.value==='orders'">{{ openOrders.length }}</small></button></nav>
        <div v-if="refreshing && !balanceReady" class="activity-loading"><van-loading size="22" vertical>{{ $t('audit.loading') }}</van-loading></div>
        <div v-if="activeTab === 'positions'" class="trade-list">
          <div v-if="marketType==='swap'" class="position-scope"><van-icon name="filter-o" aria-hidden="true"/><TradeOptionPicker v-model="closeScope" align="end" :label="$t('profile_detail.positions')" :options="[{value:'full',label:$t('audit.all')},{value:'system_tracked',label:$t('audit.tracked')}]"/></div><p v-if="closeScope==='system_tracked'">{{ $t('audit.trackedHint') }}</p>
          <article v-for="position in positions" :key="`${position.symbol}-${position.side}`" class="position-item">
            <div class="position-title">
              <div><strong>{{ normalizeSymbol(position.symbol) }}</strong><span v-if="marketType==='swap'" :class="positionPnl(position) >= 0 ? 'up' : 'down'">{{ formatSigned(positionPnl(position)) }} {{ quoteAsset }} <small>({{ formatSigned(positionPnlPercent(position)) }}%)</small></span></div>
              <small>{{ marketType==='spot' ? $t('chart_trade.holding') : `${sideText(position.side)} · ${Number(position.leverage || 1)}x` }}</small>
            </div>
            <div v-if="marketType==='spot'" class="position-data spot-position-data">
              <span>{{ $t('chart_trade.size') }} <b>{{ formatQuantity(positionSize(position)) }} {{ baseAsset }}</b></span>
              <span>{{ $t('chart_trade.unit_price') }} <b>{{ formatPrice(positionMarkPrice(position) || livePrice) }} {{ quoteAsset }}</b></span>
              <span>{{ $t('chart_trade.current_value') }} <b>{{ formatNumber(positionCurrentValue(position)) }} {{ quoteAsset }}</b></span>
            </div>
            <div v-else class="position-data">
              <span>{{ $t('chart_trade.size') }} <b>{{ formatQuantity(positionSize(position)) }}</b></span>
              <span>{{ $t('chart_trade.value') }} <b>{{ formatNumber(positionCost(position)) }} / {{ formatNumber(positionCurrentValue(position)) }} {{ quoteAsset }}</b></span>
              <span>{{ $t('chart_trade.entry') }} <b>{{ formatPrice(positionEntryPrice(position)) }}</b></span>
              <span>{{ $t('chart_trade.mark') }} <b>{{ formatPrice(positionMarkPrice(position)) }}</b></span>
            </div>
            <div class="position-actions">
              <button v-if="marketType==='swap'" type="button" class="protect-position" :disabled="submitting" @click="openProtection(position)">{{ $t('chart_trade.manage_protection') }}</button>
              <button type="button" class="close-position market-close" :disabled="submitting" @click="prepareClose(position,'market')">{{ $t('chart_trade.market_close') }}</button>
              <button type="button" class="close-position limit-close" :disabled="submitting" @click="prepareClose(position,'limit')">{{ $t('chart_trade.limit_close') }}</button>
            </div>
          </article>
          <van-empty v-if="!positions.length" :description="$t('chart_trade.no_positions')" />
        </div>

        <div v-else-if="activeTab==='positionHistory'" class="trade-list position-history-list">
          <article v-for="item in pagedPositionHistory" :key="item.id" class="history-item position-history-item">
            <header><div><strong>{{ normalizeSymbol(item.symbol || normalizedSymbol) }}</strong><span :class="item.side==='long'?'up':'down'">{{ sideText(item.side) }}</span></div><time>{{ formatTime(item.closed_at) }}</time></header>
            <div class="history-metrics">
              <span><small>{{ $t('chart_trade.closed_quantity') }}</small><b>{{ formatQuantity(item.quantity) }} {{ baseAsset }}</b></span>
              <span><small>{{ $t('chart_trade.entry_exit') }}</small><b>{{ formatPrice(item.entry_price) }} → {{ formatPrice(item.exit_price) }}</b></span>
              <span><small>{{ $t('chart_trade.fee') }}</small><b>{{ formatNumber(item.fee) }} {{ quoteAsset }}</b></span>
              <span><small>{{ $t('chart_trade.net_pnl') }}</small><b :class="Number(item.pnl)>=0?'up':'down'">{{ formatSigned(item.pnl) }} {{ quoteAsset }}</b></span>
            </div>
          </article>
          <van-empty v-if="!positionHistory.length" :description="$t(positionHistorySupported?'chart_trade.no_position_history':'chart_trade.position_history_unsupported')" />
          <AppPagination v-if="positionHistoryPageCount > 1" v-model="positionHistoryPage" class="activity-pagination" :total-items="positionHistory.length" :items-per-page="historyPageSize" :show-page-size="3" force-ellipses />
        </div>
        <div v-else class="trade-list history-list">
          <article v-for="item in visibleHistory" :key="item.id || `${item.symbol}-${item.created_at}`" class="history-item">
            <header><div><strong>{{ normalizeSymbol(item.symbol) }}</strong><span :class="historyTone(item)">{{ historySideText(item) }}</span></div><div><small>{{ statusText(item.status) }}</small><time>{{ formatTime(item.created_at) }}</time></div></header>
            <div class="history-metrics">
              <span><small>{{ $t(activeTab==='orders'?'chart_trade.price':'chart_trade.fill_price') }}</small><b>{{ formatPrice(activeTab==='orders'?item.price:item.avg_fill_price) }}</b></span>
              <span v-if="activeTab==='orders'"><small>{{ $t('chart_trade.size') }}</small><b>{{ formatQuantity(item.requested_base_qty) }} {{ baseAsset }}</b></span>
              <span><small>{{ $t('chart_trade.filled_quantity') }}</small><b>{{ formatQuantity(item.filled_amount) }} {{ baseAsset }}</b></span>
              <span><small>{{ $t('chart_trade.trade_value') }}</small><b>{{ formatNumber(Number(item.filled_amount||0)*Number(item.avg_fill_price||0)) }} {{ quoteAsset }}</b></span>
              <span><small>{{ $t('chart_trade.fee') }}</small><b>{{ tradeFeeText(item) }}</b></span>
              <span v-if="showRealizedPnl(item)"><small>{{ $t('chart_trade.realized_pnl') }}</small><b :class="Number(item.realized_pnl)>=0?'up':'down'">{{ formatSigned(item.realized_pnl) }} {{ quoteAsset }}</b></span>
            </div>
            <p v-if="item.error_msg" class="history-error">{{ item.error_msg }}</p>
            <button v-if="activeTab==='orders' && item.status!=='cancel_pending'" class="cancel-order" :disabled="submitting" @click="cancelOrder(item)">{{ $t('audit.cancelOrder') }}</button>
          </article>
          <van-empty v-if="!visibleHistory.length" :description="$t('chart_trade.no_history')" />
          <AppPagination v-if="activeTab==='history' && tradeHistoryPageCount > 1" v-model="tradeHistoryPage" class="activity-pagination" :total-items="history.length" :items-per-page="historyPageSize" :show-page-size="3" force-ellipses />
        </div>
      </div>
    </template>
    <ForthrightFuturesPanel v-else-if="market === 'Futures'" ref="brokerPanel" :symbol="symbol" @contract-change="$emit('contract-change', $event)" />
    <StockTradePanel v-else-if="isStockMarket" ref="brokerPanel" :market="market" :symbol="symbol" :chart-price="chartPrice" />
    <button v-else class="unavailable-row" @click="$router.push('/market')"><van-icon name="info-o"/><span>{{ $t('account_ui.unsupported') }}</span><van-icon name="arrow"/></button>
    <van-popup v-model:show="credentialPickerOpen" position="bottom" round teleport="body">
      <van-picker :columns="credentialActions" @cancel="credentialPickerOpen=false" @confirm="selectCredential"><template #option="option"><span class="credential-option"><ExchangeLogo :exchange="option.exchange" :size="24"/>{{ option.text }}</span></template></van-picker>
    </van-popup>
    <van-popup v-model:show="protectionOpen" position="bottom" round teleport="body" class="protection-popup">
      <section class="protection-sheet">
        <header><div><strong>{{ $t('chart_trade.manage_protection') }}</strong><small>{{ normalizedSymbol }} · {{ protectionPosition ? sideText(protectionPosition.side) : '' }}</small></div><button type="button" :aria-label="$t('common.close')" @click="protectionOpen=false"><van-icon name="cross"/></button></header>
        <div v-if="protectionLoading" class="activity-loading"><van-loading size="22" vertical>{{ $t('common.loading') }}</van-loading></div>
        <template v-else>
          <div v-if="protectionOrders.length" class="protection-orders">
            <article v-for="order in protectionOrders" :key="order.id"><span>{{ $t(order.kind==='tp'?'chart_trade.take_profit_short':'chart_trade.stop_loss_short') }}</span><strong>{{ formatPrice(order.price) }}</strong><button type="button" :disabled="submitting" @click="cancelProtection(order)">{{ $t('audit.cancelOrder') }}</button></article>
          </div>
          <p v-else-if="protectionSupported" class="protection-empty">{{ $t('chart_trade.no_protection_orders') }}</p>
          <p v-else class="protection-empty">{{ $t('chart_trade.protection_unsupported') }}</p>
          <div v-if="protectionSupported" class="protection-form">
            <div class="order-kind"><button v-for="kind in ['tp','sl']" :key="kind" type="button" :class="{active:protectionKind===kind}" @click="protectionKind=kind">{{ $t(kind==='tp'?'chart_trade.take_profit_short':'chart_trade.stop_loss_short') }}</button></div>
            <label class="ticket-field"><span>{{ $t('chart_trade.trigger_price') }}</span><div><input v-model="protectionPrice" inputmode="decimal" type="number" min="0"/><b>{{ quoteAsset }}</b></div></label>
            <button type="button" class="save-protection" :disabled="submitting||!(Number(protectionPrice)>0)" @click="saveProtection">{{ $t('common.save') }}</button>
          </div>
        </template>
      </section>
    </van-popup>
    <van-popup v-model:show="closeReviewOpen" position="bottom" round teleport="body" class="protection-popup">
      <section class="protection-sheet close-sheet">
        <header><div><strong>{{ $t(closeOrderType==='market'?'chart_trade.market_close':'chart_trade.limit_close') }}</strong><small>{{ normalizedSymbol }} · {{ closeReviewPosition ? sideText(closeReviewPosition.side) : '' }}</small></div><button type="button" :aria-label="$t('common.close')" @click="closeReviewOpen=false"><van-icon name="cross"/></button></header>
        <div class="close-size-kind">
          <button v-for="mode in ['full','quantity','amount']" :key="mode" type="button" :class="{active:closeSizeMode===mode}" @click="selectCloseSizeMode(mode)">{{ $t(mode==='full'?'chart_trade.close_full':(mode==='quantity'?'chart_trade.by_quantity':'chart_trade.by_amount')) }}</button>
        </div>
        <label v-if="closeOrderType==='limit'" class="ticket-field"><span>{{ $t('chart_trade.price') }}</span><div><input v-model="closePrice" inputmode="decimal" type="number" min="0"/><b>{{ quoteAsset }}</b></div></label>
        <label v-if="closeSizeMode!=='full'" class="ticket-field"><span>{{ $t(closeSizeMode==='quantity'?'chart_trade.close_quantity':'chart_trade.close_amount') }}</span><div><input v-model="closeValue" inputmode="decimal" type="number" min="0"/><b>{{ closeSizeMode==='quantity' ? baseAsset : quoteAsset }}</b></div></label>
        <div class="close-summary">
          <span>{{ $t('chart_trade.close_available') }}</span><strong>{{ formatQuantity(closeMaxSize()) }} {{ baseAsset }}</strong>
          <small v-if="closeSizeMode==='amount'&&closeRequestedSize()>0">{{ $t('chart_trade.estimated_close_quantity',{size:formatQuantity(closeRequestedSize()),unit:baseAsset}) }}</small>
        </div>
        <p v-if="closeValidationKey()&&closeValue!==''" class="close-error">{{ $t(closeValidationKey()) }}</p>
        <button type="button" class="submit-close" :disabled="!canSubmitClose()" @click="submitClosePosition">{{ $t(closeOrderType==='market'?'chart_trade.market_close':'chart_trade.limit_close') }}</button>
      </section>
    </van-popup>
  </section>
</template>

<script>
import { exchangeEnvironmentKey } from '@/utils/accountEnvironment'
import AppPagination from '@/components/AppPagination.vue'
import {protectionCapabilities} from '@/utils/protectionCapabilities'
import ExchangeLogo from '@/components/ExchangeLogo.vue'
import StockTradePanel from '@/components/StockTradePanel.vue'
import ForthrightFuturesPanel from '@/components/ForthrightFuturesPanel.vue'
import TradeOptionPicker from '@/components/TradeOptionPicker.vue'
import {chartAccount,buildOrder,validateOrder,tradeProductFields,isCryptoProduct,OPEN_ORDER_STATUSES} from '@/utils/tradeOrder'
import { quickOrderMessage } from '@/utils/quickOrderMessage'
import {balanceIssue,localizedBalanceIssue} from '@/utils/balanceIssue'
import ExchangeOrderBookWs from '@/utils/exchangeOrderBookWs'
import {normalizeContractOrderBook,usesNativeContractQuantity} from '@/utils/orderBookUnits'
import { showConfirmDialog, showToast } from 'vant'
import { credentialsApi, quickTradeApi } from '@/api'
import { useCredentialsStore, useQuickTradeStore } from '@/stores'

import { progressiveRefresh } from '@/utils/progressiveRefresh'
import AccountSyncStatus from '@/components/AccountSyncStatus.vue'
import { startAccountUpdates } from '@/utils/accountUpdates'

const SUPPORTED_EXCHANGES = new Set(['binance', 'okx', 'bitget', 'bybit', 'gate', 'htx'])

function isEntryOrder(marketType, side) {
  return marketType === 'swap' || side === 'buy'
}

export default {
  name: 'ChartTradePanel',
  components: { AccountSyncStatus, AppPagination, ExchangeLogo, StockTradePanel, ForthrightFuturesPanel, TradeOptionPicker },
  props: {
    market: { type: String, default: 'Crypto' },
    symbol: { type: String, default: 'BTC/USDT' },
    chartPrice: { type: Number, default: null },
    product: { type: Object, default: null },
    sourceExchange: String,
    sourceType: String,
    initialSide: { type: String, default: 'buy' }
  },
  emits: ['context-change', 'contract-change', 'side-change'],
  data() {
    return {
      positionHistory:[], positionHistorySupported:true, historyPageSize:5, tradeHistoryPage:1, positionHistoryPage:1, closeScope:'full', positionSyncedAt:0, refreshing:false, dataError:'', orderError:'', balanceReady:false, requestId:0, contextKey:'',
      marketOrderConfirmations: {},
      refreshContextVersion: 0,
      appliedRefreshVersions: {},
      orderBookReceivedAt: 0,
      credentialPickerOpen: false,
      protectionOpen: false,
      protectionLoading: false,
      protectionSupported: true,
      protectionPosition: null,
      protectionOrders: [],
      protectionKind: 'tp',
      protectionPrice: '',
      closeReviewOpen: false,
      closeReviewPosition: null,
      closeOrderType: 'market',
      closePrice: '',
      closeSizeMode: 'full',
      closeValue: '',
      activeTab: 'positions',
      activeOrderSide: this.initialSide,
      disposed: false,
      initialized: false,
      riskEnabled: false,
      submitting: false,
      pollTimer: null,
      orderBookTimer: null,
      scheduledRefreshTimer: null,
      dataSignatures: {},
      orderBook: null,
      orderBookLoading: false,
      orderBookError: false,
      orderBookRefreshing: false,
      orderBookRequestId: 0,
      orderBookContextKey: '',
      orderBookStream: null,
      orderBookStreamStatus: 'idle',
      orderBookUsingRestFallback: false,
      orderBookContractMultiplier: 0,
      form: {
        amount: '',
        buy_quantity: '',
        sell_amount: '',
        sell_quantity: '',
        buy_input_mode: 'amount',
        sell_input_mode: 'quantity',
        price: '',
        leverage: '5',
        order_type: 'market',
        margin_mode: 'cross',
        tp_price: '',
        sl_price: '',
        trailingPercent: '',
        trailingActivationPercent: ''
      }
    }
  },
  computed: {
    canOpenOrder() { return !this.submitting && (this.isCrypto || this.isStockMarket || this.market === 'Futures') },
    protectionCapabilities() { return protectionCapabilities(this.selectedCredential?.exchange_id,this.marketType,this.form.order_type) },
    credentialsStore() { return useCredentialsStore() },
    quickTradeStore() { return useQuickTradeStore() },
    isCrypto() { return String(this.market).toLowerCase() === 'crypto' && isCryptoProduct(this.product) },
    isStockMarket() { return ['usstock','hkstock'].includes(String(this.market).toLowerCase()) },
    normalizedSymbol() { return this.normalizeSymbol(this.symbol) || '--' },
    baseAsset() { return this.normalizedSymbol.split('/')[0] || '' },
    quoteAsset() { return String(this.product?.settle_currency || this.balance?.currency || this.normalizedSymbol.split('/')[1] || 'USDT').toUpperCase() },
    credentials() {
      return this.credentialsStore.items.filter((item) => SUPPORTED_EXCHANGES.has(String(item.exchange_id||'').toLowerCase()))
    },
    selectedCredentialId() { return this.quickTradeStore.selectedCredentialId },
    selectedCredential() { return this.credentials.find((item) => String(item.id) === String(this.selectedCredentialId)) || null },
    environmentKey() { return exchangeEnvironmentKey(this.selectedCredential) },
    selectedCredentialLabel() {
      if (!this.selectedCredential) return ''
      return `${this.selectedCredential.name || this.selectedCredential.exchange_id} · ${this.$t(this.environmentKey)}`
    },
    credentialActions() {
      return this.credentials.map((item) => ({ text: `${item.name || item.exchange_id} · ${String(item.exchange_id).toUpperCase()} · ${this.$t(exchangeEnvironmentKey(item))}`, value: item.id, exchange: item.exchange_id }))
    },
    marketType() { return this.quickTradeStore.marketType },
    accountDataCurrent() { return this.contextKey===JSON.stringify([this.selectedCredentialId,this.marketType,this.normalizedSymbol,this.product?.instrument_id||'',this.product?.product_type||'',this.product?.api_family||'']) },
    balance() { return this.accountDataCurrent ? this.quickTradeStore.balance : null },
    entryHint() {
      if (!isEntryOrder(this.marketType, this.activeOrderSide)) return ''
      const key = this.balance?.entry_error_hint
      return key ? this.$t(key) : ''
    },
    positions() { return this.accountDataCurrent ? this.quickTradeStore.positions : [] },
    history() { return this.accountDataCurrent ? this.quickTradeStore.history : [] },
    openOrders() { return this.history.filter(row=>OPEN_ORDER_STATUSES.has(String(row.status).toLowerCase())&&!this.isMarketOrderPositionConfirmed(row)) },
    tradeHistoryPageCount() { return Math.max(1,Math.ceil(this.history.length/this.historyPageSize)) },
    positionHistoryPageCount() { return Math.max(1,Math.ceil(this.positionHistory.length/this.historyPageSize)) },
    pagedTradeHistory() { const start=(this.tradeHistoryPage-1)*this.historyPageSize;return this.history.slice(start,start+this.historyPageSize) },
    pagedPositionHistory() { const start=(this.positionHistoryPage-1)*this.historyPageSize;return this.positionHistory.slice(start,start+this.historyPageSize) },
    visibleHistory() { return this.activeTab==='orders'?this.openOrders:this.pagedTradeHistory },
    activeBalanceAvailable() {
      return Number(this.balance?.[this.marketType]?.available ?? this.balance?.available ?? 0)
    },
    sellQuantity() {
      return this.positions.filter(p=>this.normalizeSymbol(p.symbol)===this.normalizedSymbol).reduce((total,p)=>total+Math.max(0,Number(p.available??p.free??this.positionSize(p))||0),0)
    },
    livePrice() { return Number(this.chartPrice || this.form.price || 0) },
    bestBid() { return Number(this.orderBook?.best_bid || this.orderBook?.bids?.[0]?.price || 0) },
    bestAsk() { return Number(this.orderBook?.best_ask || this.orderBook?.asks?.[0]?.price || 0) },
    orderBookSpreadBps() {
      const direct = Number(this.orderBook?.spread_bps)
      if (Number.isFinite(direct)) return direct
      const mid = Number(this.orderBook?.mid || ((this.bestBid + this.bestAsk) / 2))
      return mid > 0 ? (this.bestAsk - this.bestBid) / mid * 10000 : 0
    },
    orderBookBidShare() {
      const weighted = (rows = []) => rows.slice(0, 10).reduce((sum, row, index) => sum + Math.max(0, Number(row?.size || 0)) / Math.pow(index + 1, 0.72), 0)
      const bids = weighted(this.orderBook?.bids)
      const asks = weighted(this.orderBook?.asks)
      return bids + asks > 0 ? bids / (bids + asks) * 100 : 50
    },
    orderBookDepthMax() {
      const sizes=[...(this.orderBook?.bids||[]).slice(0,5),...(this.orderBook?.asks||[]).slice(0,5)].map(row=>Math.max(0,Number(row?.size)||0))
      return Math.max(...sizes,1)
    },
    orderBookAskRows() { return this.buildOrderBookRows(this.orderBook?.asks,true) },
    orderBookBidRows() { return this.buildOrderBookRows(this.orderBook?.bids,false) },
    estimatedNotional() {
      const amount = Math.max(0, Number(this.form.amount) || 0)
      return this.marketType === 'swap' ? amount * Math.max(1, Number(this.form.leverage) || 1) : amount
    },
    panelTabs() {
      return [
        { value: 'positions', label: this.$t('chart_trade.positions') },
        { value: 'orders', label: this.$t('audit.orders') },
        { value: 'history', label: this.$t('trading.tab_trades') },
        ...(this.marketType==='swap'?[{ value: 'positionHistory', label: this.$t('chart_trade.position_history') }]:[])
      ]
    }
  },
  watch: {
    protectionCapabilities(value) { if(!value.trailing)this.form.trailingPercent='';if(!value.activation)this.form.trailingActivationPercent='' },
    riskEnabled(value) { if(!value){this.form.tp_price='';this.form.sl_price='';this.form.trailingPercent='';this.form.trailingActivationPercent=''} },
    activeOrderSide(side) { this.$emit('side-change', side) },
    '$route.query.credential_id'() { if(this.$route.path==='/indicators/chart' && this.$route.query.credential_id) this.applyRequestedAccount() },
    selectedCredentialId() { const scope=this.selectedCredential?.market_scope;if(['spot','swap'].includes(scope))this.quickTradeStore.setMarketType(scope);this.resetMarketOrderConfirmations();this.clearSpotInputs();this.form.price='';this.form.tp_price='';this.form.sl_price='';this.form.trailingPercent='';this.form.trailingActivationPercent='';this.scheduleTradeRefresh();this.emitContext() },
    marketType(value) { this.resetMarketOrderConfirmations();if(value!=='swap'&&this.activeTab==='positionHistory')this.activeTab='positions';this.scheduleTradeRefresh();this.emitContext() },
    symbol() { this.resetMarketOrderConfirmations();this.clearSpotInputs();this.form.price='';this.form.tp_price='';this.form.sl_price='';this.form.trailingPercent='';this.form.trailingActivationPercent='';this.scheduleTradeRefresh() },
    product: {deep:true,handler(){const required=String(this.product?.market_type||'').toLowerCase();if(['spot','swap'].includes(required)&&required!==this.marketType)this.quickTradeStore.setMarketType(required);this.scheduleTradeRefresh()}},
    history() { this.tradeHistoryPage=Math.min(this.tradeHistoryPage,this.tradeHistoryPageCount) },
    positionHistory() { this.positionHistoryPage=Math.min(this.positionHistoryPage,this.positionHistoryPageCount) },
    chartPrice(value) {
      if (Number(value) > 0 && !Number(this.form.price)) this.form.price = String(value)
    }
  },
  async mounted() {
    if (!this.isCrypto) return
    await this.bootstrap()
    if (!this.disposed && this.initialized) this.startPolling()
  },
  activated() { if (this.initialized) this.startPolling() },
  deactivated() { this.stopPolling() },
  beforeUnmount() { this.disposed = true; this.stopPolling();this.refreshContextVersion=++this.requestId;this.orderBookRequestId++ },
  methods: {
    async openOrder(side) {
      if (!this.canOpenOrder || !['buy', 'sell'].includes(side)) return
      this.activeOrderSide = side
      await this.$nextTick()
      if (this.isCrypto) this.$refs.orderForm?.focus({ preventScroll: true })
      else await this.$refs.brokerPanel?.openOrder(side)
    },
    resetHistoryPagination() {
      this.tradeHistoryPage=1
      this.positionHistoryPage=1
    },
    scheduleTradeRefresh() {
      if (!this.initialized || this.disposed) return
      if(this.scheduledRefreshTimer)clearTimeout(this.scheduledRefreshTimer)
      this.scheduledRefreshTimer=setTimeout(()=>{this.scheduledRefreshTimer=null;if(document.hidden)return;void this.refreshTradeData();this.restartOrderBookFeed()},0)
    },
    stableDataSignature(value) {
      try{return JSON.stringify(value??null)}catch{return String(value)}
    },
    updateStoreIfChanged(name,value,setter) {
      const signature=this.stableDataSignature(value)
      if(this.dataSignatures[name]===signature)return
      this.dataSignatures={...this.dataSignatures,[name]:signature}
      setter(value)
    },
    positionSizeForSide(side) {
      const target=this.positionSide(side)
      return this.positions.reduce((total,position)=>{
        if(this.normalizeSymbol(position.symbol||this.normalizedSymbol)!==this.normalizedSymbol||this.positionSide(position.side)!==target)return total
        return total+Math.max(0,Math.abs(this.positionSize(position))||0)
      },0)
    },
    rememberMarketOrderConfirmation(tradeId,positionSide,baselineSize,direction) {
      const key=String(tradeId||'')
      if(!key)return
      this.marketOrderConfirmations={...this.marketOrderConfirmations,[key]:{positionSide:this.positionSide(positionSide),baselineSize:Math.max(0,Number(baselineSize)||0),direction:direction==='decrease'?'decrease':'increase',expiresAt:Date.now()+20000}}
    },
    isMarketOrderPositionConfirmed(trade) {
      if(!trade||String(trade.order_type||'').toLowerCase()!=='market')return false
      const marker=this.marketOrderConfirmations[String(trade.id||'')]
      if(!marker||Date.now()>Number(marker.expiresAt||0))return false
      const current=this.positionSizeForSide(marker.positionSide),baseline=Number(marker.baselineSize)||0,tolerance=Math.max(1e-12,baseline*1e-9)
      return marker.direction==='decrease'?current<baseline-tolerance:current>baseline+tolerance
    },
    pruneMarketOrderConfirmations() {
      const terminal=new Set(['filled','cancelled','canceled','failed','rejected','expired']),statuses=new Map(this.history.map(row=>[String(row.id||''),String(row.status||'').toLowerCase()])),now=Date.now()
      this.marketOrderConfirmations=Object.entries(this.marketOrderConfirmations).reduce((next,[key,marker])=>{if(now<=Number(marker.expiresAt||0)&&!terminal.has(statuses.get(key)))next[key]=marker;return next},{})
    },
    resetMarketOrderConfirmations() {
      this.marketOrderConfirmations={}
    },
    applyRequestedAccount() {
      if (!this.isCrypto) return
      const account = chartAccount(this.credentials, this.sourceExchange, this.sourceType,
        this.$route.query.credential_id, this.selectedCredentialId)
      this.quickTradeStore.setMarketType(this.sourceType)
      this.quickTradeStore.setSelectedCredential(account?.id)
      if (account) this.quickTradeStore.setExchangeId(this.sourceExchange)
    },
    async bootstrap() {
      const [credentialsResult] = await Promise.allSettled([credentialsApi.list()])
      if (this.disposed) return
      if (credentialsResult.status !== 'fulfilled') {
        this.quickTradeStore.setSelectedCredential(null)
        this.dataError = this.$t('audit.loadFailed')
        return
      }
      this.credentialsStore.setItems(credentialsResult.value.data || [])
      this.applyRequestedAccount()
      await this.$nextTick()
      if (this.disposed) return
      this.initialized = true
      if (Number(this.chartPrice) > 0) this.form.price = String(this.chartPrice)
      await Promise.all([this.refreshTradeData(),this.refreshOrderBook()])
    },
    availableForSide(side) {
      if(this.marketType!=='spot')return this.activeBalanceAvailable
      const price=Math.max(0,Number(this.form.order_type==='limit'?this.form.price:this.livePrice)||0)
      if(this.spotInputMode(side)==='quantity')return side==='buy'?(price>0?this.activeBalanceAvailable/price:0):this.sellQuantity
      return side==='buy'?this.activeBalanceAvailable:this.sellQuantity*price
    },
    maxNotional(side) {
      if(this.marketType==='spot')return side==='sell'?this.sellQuantity*Math.max(0,Number(this.form.order_type==='limit'?this.form.price:this.livePrice)||0):this.activeBalanceAvailable
      return this.activeBalanceAvailable*Math.max(1,Number(this.form.leverage)||1)
    },
    canSubmitSide(side) {
      if(this.entryHint)return false
      if (!this.isCrypto || !this.initialized || !this.accountDataCurrent) return false
      const requested=this.marketType==='spot'?Number(this.spotInputValue(side)):Number(this.form.amount)
      return Boolean(this.balanceReady&&!this.submitting&&this.selectedCredential&&requested>0&&requested<=this.availableForSide(side)&&(this.form.order_type!=='limit'||Number(this.form.price)>0)&&(this.marketType!=='swap'||(Number(this.form.leverage)>=1&&Number(this.form.leverage)<=125)))
    },
    spotInputMode(side) { return (side==='buy'?this.form.buy_input_mode:this.form.sell_input_mode)||(side==='buy'?'amount':'quantity') },
    spotInputField(side) { return this.spotInputMode(side)==='quantity'?`${side}_quantity`:(side==='buy'?'amount':'sell_amount') },
    spotInputValue(side) { return this.form[this.spotInputField(side)] },
    spotInputUnit(side) { return this.spotInputMode(side)==='quantity'?this.baseAsset:this.quoteAsset },
    spotInputLabel(side) { return `chart_trade.${side}_${this.spotInputMode(side)}` },
    setSpotInputMode(side,mode) { if(!this.submitting&&['quantity','amount'].includes(mode))this.form[`${side}_input_mode`]=mode },
    setSpotInputValue(side,value) { this.form[this.spotInputField(side)]=value },
    clearSpotInputs() { this.form.amount='';this.form.buy_quantity='';this.form.sell_amount='';this.form.sell_quantity='' },
    openCredentialPicker() {
      if (!this.credentialActions.length) { this.$router.push('/profile/credentials/new'); return }
      this.credentialPickerOpen = true
    },
    selectCredential(payload) {
      const option = payload?.selectedOptions?.[0] || payload?.selectedOption || payload
      this.quickTradeStore.setSelectedCredential(option?.value)
      this.credentialPickerOpen = false
    },
    setMarketType(value) {
      if(this.submitting)return
      const scope=this.selectedCredential?.market_scope;if(['spot','swap'].includes(scope)&&scope!==value)return
      this.form.tp_price='';this.form.sl_price='';this.form.trailingPercent='';this.form.trailingActivationPercent=''
      this.quickTradeStore.setMarketType(value)
      this.form.leverage = value === 'spot' ? '1' : (Number(this.form.leverage) > 1 ? this.form.leverage : '5')
    },
    emitContext() {
      if (!this.initialized || this.disposed || !this.isCrypto || !this.selectedCredential) return
      const exchangeId = this.selectedCredential?.exchange_id || ''
      this.quickTradeStore.setExchangeId(exchangeId)
      this.$emit('context-change', { exchangeId, marketType: this.marketType })
    },
    async refreshTradeData({ freshPositions = false, positionsOnly = false, confirmBalance = false } = {}) {
      if(freshPositions && this.pollTimer)this.startAccountPolling()
      const key=JSON.stringify([this.selectedCredentialId,this.marketType,this.normalizedSymbol,this.product?.instrument_id||'',this.product?.product_type||'',this.product?.api_family||''])
      if(this.refreshing&&key===this.contextKey&&!freshPositions)return
      const contextChanged=key!==this.contextKey
      const version=++this.requestId;this.contextKey=key
      if(contextChanged||(freshPositions&&!positionsOnly)){this.refreshContextVersion=version;this.appliedRefreshVersions={}}
      this.refreshing=true
      if(contextChanged){this.dataError='';this.positionSyncedAt=0}
      if(contextChanged){this.resetHistoryPagination();this.resetMarketOrderConfirmations();this.orderError='';this.balanceReady=false;this.dataSignatures={...this.dataSignatures,balance:'null',positions:'[]',history:'[]',positionHistory:'[]'};this.quickTradeStore.setBalance(null);this.quickTradeStore.setPositions([]);this.quickTradeStore.setHistory([]);this.positionHistory=[];this.positionHistorySupported=true}
      if(!this.selectedCredential||!this.isCrypto){this.refreshing=false;return}
      const product={...this.product,symbol:this.normalizedSymbol}
      const params={credential_id:this.selectedCredentialId,symbol:this.normalizedSymbol,market_type:this.marketType,limit:200}
      const current=()=>key===this.contextKey&&version>=this.refreshContextVersion
      const accept=name=>{
        if(version<(this.appliedRefreshVersions[name]||0))return false
        this.appliedRefreshVersions[name]=version
        return true
      }
      let hadError=false
      const failed=()=>{hadError=true;this.dataError=this.$t('audit.loadFailed')}
      const jobs=[
        {name:'balance',load:()=>quickTradeApi.getBalance(params.credential_id,params.market_type,product,freshPositions===true),apply:({data})=>{
          const issue=balanceIssue(data,params.market_type)
          this.updateStoreIfChanged('balance',issue?null:data,value=>this.quickTradeStore.setBalance(value))
          this.balanceReady=!issue
          if(issue){hadError=true;this.dataError=localizedBalanceIssue(issue,this.$t.bind(this),key=>this.$te?.(key)===true)}
        },reject:()=>{this.balanceReady=false;failed()}},
        {name:'history',load:()=>quickTradeApi.getHistory(params),apply:response=>{
          this.updateStoreIfChanged('history',response.data,value=>this.quickTradeStore.setHistory(value))
          if(response.protectionAlerts?.length)this.orderError=this.$t('quickTrade.protection.reviewRequired')
          this.pruneMarketOrderConfirmations()
        },reject:failed},
        {name:'positions',load:()=>quickTradeApi.getPosition({credentialId:params.credential_id,symbol:params.symbol,marketType:params.market_type,product,refresh:freshPositions===true}),apply:({data})=>{
          this.updateStoreIfChanged('positions',data,value=>this.quickTradeStore.setPositions(value))
          this.positionSyncedAt=Date.now()
          this.pruneMarketOrderConfirmations()
        },reject:failed}
      ]
      if(params.market_type==='swap')jobs.push({name:'positionHistory',load:()=>quickTradeApi.getPositionHistory(params),apply:({data})=>{
        this.positionHistorySupported=data.supported
        this.updateStoreIfChanged('positionHistory',data.positions,value=>{this.positionHistory=value})
      },reject:failed})
      const activeJobs=positionsOnly?jobs.filter(job=>job.name==='positions'||(confirmBalance&&job.name==='balance')):jobs
      await progressiveRefresh(activeJobs,current,accept)
      if(current()&&version===this.requestId){this.refreshing=false;if(!hadError)this.dataError=''}
    },
    orderBookFeedContext() {
      const exchangeId=String(this.selectedCredential?.exchange_id||this.product?.exchange_id||'').toLowerCase()
      return {exchangeId,contextKey:JSON.stringify([this.selectedCredentialId,exchangeId,this.marketType,this.normalizedSymbol])}
    },
    captureOrderBookMetadata(payload) {
      const multiplier=Number(payload?.contract_multiplier||0)
      if(!(multiplier>0)||multiplier===this.orderBookContractMultiplier)return false
      this.orderBookContractMultiplier=multiplier
      return true
    },
    applyOrderBookSnapshot(payload, receivedAt = Date.now()) {
      if(!payload||!Array.isArray(payload.bids)||!Array.isArray(payload.asks))return
      this.captureOrderBookMetadata(payload)
      const {exchangeId}=this.orderBookFeedContext()
      const normalized=usesNativeContractQuantity(exchangeId,this.marketType)
        ? normalizeContractOrderBook(payload,this.orderBookContractMultiplier)
        : payload
      const compact={...normalized,bids:normalized.bids.slice(0,10),asks:normalized.asks.slice(0,10)}
      this.orderBookReceivedAt=receivedAt
      const signature=this.stableDataSignature(compact)
      if(this.dataSignatures.orderBook!==signature){this.dataSignatures={...this.dataSignatures,orderBook:signature};this.orderBook=compact}
      this.orderBookError=false
      this.orderBookLoading=false
    },
    async refreshOrderBook() {
      if(!this.selectedCredential||!this.isCrypto)return
      const {exchangeId,contextKey}=this.orderBookFeedContext()
      if(!exchangeId)return
      if(this.orderBookRefreshing&&contextKey===this.orderBookContextKey)return
      const version=++this.orderBookRequestId
      this.orderBookContextKey=contextKey
      this.orderBookRefreshing=true
      this.orderBookLoading=!this.orderBook
      if(!this.orderBook)this.orderBookError=false
      try {
        const response=await quickTradeApi.getOrderBook({exchange_id:exchangeId,symbol:this.normalizedSymbol,market_type:this.marketType,limit:10})
        if(version!==this.orderBookRequestId)return
        const payload=response?.data?.data||response?.data
        if(!payload||!Array.isArray(payload.bids)||!Array.isArray(payload.asks))throw new Error('INVALID_ORDER_BOOK')
        const metadataChanged=this.captureOrderBookMetadata(payload)
        if(metadataChanged&&this.orderBook)this.applyOrderBookSnapshot(this.orderBook,this.orderBookReceivedAt)
        if(this.orderBookStreamStatus!=='live'||this.orderBookUsingRestFallback||!this.orderBook)this.applyOrderBookSnapshot(payload)
      }catch{
        if(version===this.orderBookRequestId&&(!this.orderBook||this.orderBookUsingRestFallback))this.orderBookError=true
      }finally{
        if(version===this.orderBookRequestId){this.orderBookLoading=false;this.orderBookRefreshing=false}
      }
    },
    connectOrderBookStream() {
      const {exchangeId}=this.orderBookFeedContext()
      this.orderBookStream=new ExchangeOrderBookWs()
      const connected=this.orderBookStream.connect(this.normalizedSymbol,{
        onSnapshot:payload=>{
          this.orderBookStreamStatus='live'
          this.orderBookUsingRestFallback=false
          if(this.orderBookTimer)window.clearInterval(this.orderBookTimer)
          this.orderBookTimer=null
          this.applyOrderBookSnapshot(payload)
        },
        onStatus:status=>{this.orderBookStreamStatus=status},
        onFallback:()=>this.startRestOrderBookFallback(),
        onUnavailable:()=>this.startRestOrderBookFallback()
      },exchangeId,{marketType:this.marketType})
      if(!connected)this.startRestOrderBookFallback()
    },
    startRestOrderBookFallback() {
      if(!this.selectedCredential||!this.isCrypto)return
      this.orderBookUsingRestFallback=true
      void this.refreshOrderBook()
      if(!this.orderBookTimer)this.orderBookTimer=window.setInterval(()=>{if(!document.hidden&&!this.submitting)void this.refreshOrderBook()},2000)
    },
    restartOrderBookFeed() {
      if(this.orderBookStream)this.orderBookStream.disconnect()
      this.orderBookStream=null
      if(this.orderBookTimer)window.clearInterval(this.orderBookTimer)
      this.orderBookTimer=null
      const {exchangeId,contextKey}=this.orderBookFeedContext()
      if(contextKey!==this.orderBookContextKey){
        this.orderBookRequestId++
        this.orderBookContextKey=contextKey
        this.orderBook=null
        this.orderBookError=false
        this.orderBookContractMultiplier=0
        this.dataSignatures={...this.dataSignatures,orderBook:null}
      }
      this.orderBookStreamStatus='connecting'
      this.orderBookUsingRestFallback=false
      if(!this.selectedCredential||!this.isCrypto||!exchangeId)return
      void this.refreshOrderBook()
      this.connectOrderBookStream()
    },
    async submitOrder(side) {
      if(this.submitting||this.entryHint)return
      if(!this.isCrypto){showToast(this.$t('account_ui.unsupported'));return}
      this.orderError=''
      let payload
      try { payload=buildOrder({credentialId:this.selectedCredentialId,symbol:this.normalizedSymbol,marketType:this.marketType,form:this.form,side,product:this.product,exchangeId:this.selectedCredential?.exchange_id}) } catch(error) { this.orderError=this.$t(error.message);return }
      const available=this.availableForSide(side)
      const error=validateOrder(payload,{available,price:this.livePrice,balanceReady:this.balanceReady})
      if(error){showToast(this.$t(error));return}
      const key=this.contextKey
      this.submitting=true
      try {
        if(key!==this.contextKey){showToast(this.$t('audit.accountChanged'));return}
        const positionSide=side==='buy'?'long':'short',baselineSize=this.positionSizeForSide(positionSide)
        const response=await quickTradeApi.placeOrder(payload)
        if(key!==this.contextKey)return
        const tradeId=response?.data?.trade_id||response?.data?.id
        if(this.marketType==='swap'&&payload.order_type==='market'&&tradeId)this.rememberMarketOrderConfirmation(tradeId,positionSide,baselineSize,'increase')
        if(['failed','dispatching'].includes(response?.data?.protection_status)) {
          this.orderError=this.$t('quickTrade.protection.reviewRequired')
          showToast(this.orderError)
        } else if(response?.data?.protection_status==='pending_fill') {
          showToast(this.$t('quickTrade.protection.pendingFill'))
        } else showToast({message:this.$t('chart_trade.order_success'),type:'success'})
        this.clearSpotInputs();void this.refreshTradeData({freshPositions:true});this.activeTab='positions'
      } catch(error) {
        if(key===this.contextKey&&error!=='cancel'&&error!=='close'&&error?.message){
          this.orderError=quickOrderMessage(error,this.$t.bind(this))
          this.$nextTick(()=>this.$refs.orderNotice?.scrollIntoView?.({block:'nearest'}))
        }
      }
      finally {this.submitting=false}
    },
    prepareClose(position,orderType='market') {
      this.closeReviewPosition=position
      this.closeOrderType=orderType==='limit'?'limit':'market'
      this.closePrice=String(this.positionMarkPrice(position)||this.livePrice||'')
      this.closeSizeMode='full'
      this.closeValue=''
      this.closeReviewOpen=true
    },
    selectCloseSizeMode(mode) {
      this.closeSizeMode=['quantity','amount'].includes(mode)?mode:'full'
      this.closeValue=''
    },
    closeMaxSize(position=this.closeReviewPosition) {
      return Math.max(0,Math.abs(this.positionSize(position))||0)
    },
    closeReferencePrice() {
      if(this.closeOrderType==='limit')return Math.max(0,Number(this.closePrice)||0)
      return Math.max(0,this.positionMarkPrice(this.closeReviewPosition)||this.livePrice||this.positionEntryPrice(this.closeReviewPosition)||0)
    },
    closeRequestedSize() {
      if(this.closeSizeMode==='full')return this.closeMaxSize()
      const value=Math.max(0,Number(this.closeValue)||0)
      if(this.closeSizeMode==='quantity')return value
      const price=this.closeReferencePrice()
      return price>0?Number((value/price).toPrecision(12)):0
    },
    closeValidationKey() {
      if(!this.closeReviewPosition||!(this.closeMaxSize()>0))return 'chart_trade.close_size_invalid'
      if(this.closeOrderType==='limit'&&!(Number(this.closePrice)>0))return 'chart_trade.close_price_invalid'
      if(this.closeSizeMode==='amount'&&!(this.closeReferencePrice()>0))return 'chart_trade.close_price_unavailable'
      if(this.closeSizeMode!=='full'&&!(Number(this.closeValue)>0))return 'chart_trade.close_size_invalid'
      if(this.closeRequestedSize()>this.closeMaxSize()*(1+1e-9))return 'chart_trade.close_size_exceeds'
      return ''
    },
    canSubmitClose() {
      return !this.submitting&&!this.closeValidationKey()
    },
    async submitClosePosition() {
      if(!this.closeReviewPosition)return
      const success=await this.closePosition(this.closeReviewPosition)
      if(success)this.closeReviewOpen=false
    },
    async closePosition(position) {
      if(this.submitting)return
      const validationKey=this.closeValidationKey()
      if(validationKey){showToast(this.$t(validationKey));return false}
      const key=this.contextKey
      const partial=this.closeSizeMode!=='full'
      const closeScope=partial?'full':(this.marketType==='swap'?this.closeScope:'full')
      const size=partial?this.closeRequestedSize():0
      const payload={credential_id:this.selectedCredentialId,symbol:this.normalizeSymbol(position.symbol||this.symbol),market_type:this.marketType,close_scope:closeScope,position_side:this.positionSide(position.side),order_type:this.closeOrderType,price:this.closeOrderType==='limit'?Number(this.closePrice):0,size,source:'indicator',...tradeProductFields(this.product)}
      this.submitting=true
      try {
        if(key!==this.contextKey){showToast(this.$t('audit.accountChanged'));return false}
        const baselineSize=this.positionSizeForSide(payload.position_side)
        const response=await quickTradeApi.closePosition(payload)
        let closeData=response?.data||{}
        if(!partial&&closeScope==='full'&&payload.order_type==='market') {
          for(let attempt=0;attempt<2&&key===this.contextKey&&closeData.close_complete===false&&Number(closeData.retry_close_size)>0;attempt++) {
            const retry=await quickTradeApi.closePosition({...payload,size:Number(closeData.retry_close_size)})
            closeData=retry?.data||{}
          }
        }
        if(key!==this.contextKey)return true
        const tradeId=closeData.trade_id||closeData.id
        if(payload.order_type==='market'&&tradeId)this.rememberMarketOrderConfirmation(tradeId,payload.position_side,baselineSize,'decrease')
        showToast(this.$t('chart_trade.close_success'))
        void this.refreshTradeData({freshPositions:true})
        return true
      }
      catch(error){if(key===this.contextKey&&error?.message)this.orderError=error.localizedMessage||error.message;return false}finally{this.submitting=false}
    },
    async cancelOrder(item) {
      if(this.submitting)return
      const key=this.contextKey
      this.submitting=true
      try{await showConfirmDialog({title:this.$t('audit.cancelOrder'),message:this.$t('audit.confirmCancel')+'\n'+item.symbol+' · '+item.id});if(key!==this.contextKey)return;await quickTradeApi.cancelOrder(item.id);if(key===this.contextKey)void this.refreshTradeData({freshPositions:true})}catch(error){if(key===this.contextKey&&error?.message)this.dataError=error.message}finally{this.submitting=false}
    },
    async openProtection(position) {
      this.protectionPosition=position;this.protectionOpen=true;this.protectionPrice='';this.protectionKind='tp';this.protectionLoading=true
      try{const res=await quickTradeApi.getPositionProtection({credential_id:this.selectedCredentialId,symbol:this.normalizeSymbol(position.symbol||this.symbol),market_type:this.marketType});this.protectionSupported=res.data.supported;this.protectionOrders=res.data.orders.filter(order=>!order.side||order.side===this.positionSide(position.side))}
      catch(_){this.protectionSupported=false;this.protectionOrders=[]}
      finally{this.protectionLoading=false}
    },
    async saveProtection() {
      if(this.submitting||!this.protectionPosition||!(Number(this.protectionPrice)>0))return
      const key=this.contextKey,position=this.protectionPosition
      this.submitting=true
      try{
        await quickTradeApi.updatePositionProtection({credential_id:this.selectedCredentialId,symbol:this.normalizeSymbol(position.symbol||this.symbol),position_side:this.positionSide(position.side),action:'create',kind:this.protectionKind,price:Number(this.protectionPrice)})
        if(key!==this.contextKey)return
        showToast({message:this.$t('chart_trade.protection_saved'),type:'success'})
        void this.refreshTradeData({freshPositions:true})
        await this.openProtection(position)
      }
      catch(error){if(key===this.contextKey&&error?.message)this.dataError=error.message}
      finally{this.submitting=false}
    },
    async cancelProtection(order) {
      if(this.submitting||!this.protectionPosition)return
      const key=this.contextKey,position=this.protectionPosition
      this.submitting=true
      try{
        await quickTradeApi.updatePositionProtection({credential_id:this.selectedCredentialId,symbol:this.normalizeSymbol(position.symbol||this.symbol),position_side:this.positionSide(position.side),action:'cancel',kind:order.kind||'tp',order_id:String(order.id)})
        if(key!==this.contextKey)return
        void this.refreshTradeData({freshPositions:true})
        await this.openProtection(position)
      }
      catch(error){if(key===this.contextKey&&error?.message)this.dataError=error.message}
      finally{this.submitting=false}
    },
    setAmountByPercent(pct,side='buy') {
      const value=this.availableForSide(side)*pct/100
      if(this.marketType==='spot')this.form[this.spotInputField(side)]=String(this.spotInputMode(side)==='quantity'?Math.floor(value*1e8)/1e8:Math.floor(value*100)/100)
      else this.form.amount=String(Math.floor(value*100)/100)
    },
    normalizeSymbol(value) {
      let symbol = String(value || '').trim().toUpperCase().replace('-SWAP', '')
      if (symbol.includes(':')) symbol = symbol.split(':')[0]
      if (!symbol.includes('/') && symbol.endsWith('USDT')) symbol = `${symbol.slice(0, -4)}/USDT`
      return symbol
    },
    sideText(value) { return this.$t(['buy', 'long'].includes(String(value).toLowerCase()) ? 'chart_trade.long' : 'chart_trade.short') },
    positionSide(value) { return ['sell','short'].includes(String(value).toLowerCase())?'short':'long' },
    historySideText(item) {
      if(item?.is_close)return this.$t(String(item.close_side).toLowerCase()==='short'?'chart_trade.close_short':'chart_trade.close_long')
      if(item?.market_type==='spot'||item?.position_effect==='unknown')return this.$t(String(item.side).toLowerCase()==='buy'?'chart_trade.buy':'chart_trade.sell')
      return this.sideText(item?.side)
    },
    historyTone(item) {
      if(item?.is_close)return String(item.close_side).toLowerCase()==='short'?'up':'down'
      return String(item?.side).toLowerCase()==='buy'?'up':'down'
    },
    showRealizedPnl(item) { return item?.market_type==='swap'&&Boolean(item?.is_close)&&item?.realized_pnl!==null&&item?.realized_pnl!==undefined },
    tradeFeeText(item) {
      const quote=Number(item?.commission_quote)
      if(Number.isFinite(quote)&&quote>0)return `${this.formatNumber(quote)} ${this.quoteAsset}`
      const fee=Number(item?.commission)
      if(Number.isFinite(fee)&&fee>0)return `${this.formatQuantity(fee)}${item?.commission_ccy?` ${item.commission_ccy}`:''}`
      return String(item?.fee_status||'').toLowerCase()==='actual_zero'?`0 ${this.quoteAsset}`:'—'
    },
    statusText(value) {
      const status = String(value || 'submitted').toLowerCase()
      if (status === 'expired') return this.$t('quickTrade.status.expired')
      const known = ['filled', 'submitted', 'failed', 'canceled'].includes(status) ? status : null
      if(!known)return status
      return this.$t(`chart_trade.status_${known}`)
    },
    positionSize(position) { return Number(position?.size ?? position?.quantity ?? position?.qty ?? position?.amount ?? 0) },
    positionEntryPrice(position) { return Number(position?.entry_price ?? position?.avg_price ?? 0) },
    positionSnapshotMarkPrice(position) { return Number(position?.mark_price ?? position?.current_price ?? position?.price ?? 0) },
    positionRealtimePrice(position) {
      const symbol=this.normalizeSymbol(position?.symbol||this.symbol)
      if(symbol!==this.normalizedSymbol)return 0
      return Math.max(0,Number(this.livePrice)||0)
    },
    positionMarkPrice(position) {
      const snapshot=this.positionSnapshotMarkPrice(position)
      return this.marketType==='swap'?(snapshot||this.positionRealtimePrice(position)):(this.positionRealtimePrice(position)||snapshot)
    },
    positionContractMultiplier(position) {
      const explicit=Math.abs(Number(position?.contract_multiplier??position?.contract_size??position?.ct_val??0))
      if(explicit>0)return explicit
      const size=Math.abs(this.positionSize(position)),mark=this.positionSnapshotMarkPrice(position)
      const notional=Math.abs(Number(position?.notional_usdt??position?.notionalUsd??position?.position_value??0))
      const inferred=size>0&&mark>0&&notional>0?notional/(size*mark):0
      if(Number.isFinite(inferred)&&inferred>0)return inferred
      const bookMultiplier=Math.abs(Number(this.orderBookContractMultiplier)||0)
      return this.marketType==='swap'&&bookMultiplier>0?bookMultiplier:1
    },
    positionDerivedPnl(position) {
      const size=Math.abs(this.positionSize(position)),entry=this.positionEntryPrice(position),mark=this.positionMarkPrice(position)||this.livePrice
      if(!(size>0&&entry>0&&mark>0))return 0
      const side=String(position?.side||position?.position_side||position?.direction||'long').toLowerCase()
      const direction=['short','sell'].includes(side)?-1:1
      const multiplier=this.positionContractMultiplier(position)
      return (mark-entry)*size*direction*multiplier
    },
    positionPnl(position) {
      const reported=Number(position?.unrealized_pnl??position?.pnl),derived=this.positionDerivedPnl(position)
      return Number.isFinite(reported)&&(Math.abs(reported)>1e-12||Math.abs(derived)<=1e-12)?reported:derived
    },
    positionCost(position) {
      return Math.abs(this.positionSize(position)*this.positionEntryPrice(position)*this.positionContractMultiplier(position))
    },
    positionCurrentValue(position) {
      const price=this.positionMarkPrice(position)||this.livePrice
      return Math.abs(this.positionSize(position)*price*this.positionContractMultiplier(position))
    },
    positionPnlPercent(position) {
      const explicitMargin=Number(position?.initial_margin??position?.position_margin??position?.margin)
      const leverage=Math.max(1,Number(position?.leverage)||1)
      const margin=Number.isFinite(explicitMargin)&&explicitMargin>0?explicitMargin:this.positionCost(position)/leverage
      return margin>0?this.positionPnl(position)/margin*100:0
    },
    formatQuantity(value) { return Number(value||0).toLocaleString(undefined,{maximumFractionDigits:8}) },
    buildOrderBookRows(rows,reverse) {
      let total=0
      const normalized=(rows||[]).slice(0,5).map(row=>{
        const price=Math.max(0,Number(row?.price)||0),size=Math.max(0,Number(row?.size)||0)
        total+=Math.max(0,Number(row?.notional)||price*size)
        return {price,size,total,depthPercent:Math.max(2,Math.min(100,Math.sqrt(size/this.orderBookDepthMax)*100))}
      }).filter(row=>row.price>0&&row.size>0)
      return reverse?normalized.reverse():normalized
    },
    formatDepthValue(value) {
      const number=Math.max(0,Number(value)||0)
      if(number>=1e9)return `${(number/1e9).toFixed(number>=1e10?1:2)}B`
      if(number>=1e6)return `${(number/1e6).toFixed(number>=1e7?1:2)}M`
      if(number>=1e3)return `${(number/1e3).toFixed(number>=1e4?1:2)}K`
      return number.toLocaleString(undefined,{maximumFractionDigits:number>=100?2:6})
    },
    formatNumber(value) { return formatMoney(value) },
    formatPrice(value) {
      const number = Number(value || 0)
      if (!number) return '--'
      return number.toLocaleString('en-US', { minimumFractionDigits: number >= 100 ? 2 : 4, maximumFractionDigits: number >= 100 ? 2 : 6 })
    },
    formatSpread(value) { return Number.isFinite(Number(value)) ? `${Number(value).toFixed(2)} bps` : '—' },
    formatSigned(value) { const number = Number(value || 0); return `${number > 0 ? '+' : ''}${number.toFixed(2)}` },
    formatTime(value) { const date = new Date(typeof value === 'number' && value < 1e11 ? value * 1000 : value); return Number.isNaN(date.getTime()) ? '-' : `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` },
    startPolling() {
      this.stopPolling()
      this.restartOrderBookFeed()
      this.startAccountPolling()
      this._stopAccountUpdates = startAccountUpdates({
        context: () => this.isCrypto ? { credentialId: this.selectedCredentialId, symbol: this.normalizedSymbol, market: this.marketType } : null,
        busy: () => this.submitting || this.refreshing,
        refresh: () => this.refreshTradeData({ freshPositions: true })
      })
    },
    startAccountPolling() {
      if(this.pollTimer)window.clearInterval(this.pollTimer)
      this.pollTimer=window.setInterval(()=>{if(!document.hidden&&!this.submitting)void this.refreshTradeData()},60000)
    },
    stopPolling() {
      this._stopAccountUpdates?.()
      this._stopAccountUpdates = null
      if(this.pollTimer)window.clearInterval(this.pollTimer)
      if(this.orderBookTimer)window.clearInterval(this.orderBookTimer)
      if(this.scheduledRefreshTimer)clearTimeout(this.scheduledRefreshTimer)
      if(this.orderBookStream)this.orderBookStream.disconnect()
      this.orderBookStream=null
      this.orderBookStreamStatus='idle'
      this.orderBookUsingRestFallback=false
      this.pollTimer=null;this.orderBookTimer=null;this.scheduledRefreshTimer=null
    }
  }
}

function formatMoney(value) { return Number(value || 0).toFixed(2) }
</script>

<style scoped>
.trade-terminal { margin: 10px var(--page-gutter) 0; overflow: hidden; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--bg-elevated); color: var(--text); }
.terminal-head { min-height: 50px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 12px; border-bottom: 1px solid var(--hairline); }
.terminal-head > div { display: flex; flex-direction: column; gap: 2px; }
.terminal-head .eyebrow { color: var(--text-3); font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; }
.terminal-head strong { font-size: 15px; font-weight: 900; }
.account-link { min-width: 0; display: flex; align-items: center; justify-content: flex-end; gap: 6px; border: 0; background: transparent; color: var(--text-2); font-size: 11px; font-weight: 700; }
.account-link .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--text-4); }
.account-link .status-dot.online { background: var(--up); box-shadow: 0 0 0 3px var(--up-soft); }
.account-strip { display: grid; grid-template-columns: 1.5fr 1fr .7fr; padding: 9px 12px; border-bottom: 1px solid var(--hairline); }
.account-strip > div { display: flex; flex-direction: column; gap: 4px; }
.account-strip > div + div { padding-left: 10px; border-left: 1px solid var(--hairline); }
.account-strip span { color: var(--text-3); font-size: 10px; }
.account-strip strong { font-size: 13px; font-variant-numeric: tabular-nums; }
.account-strip small { color: var(--text-3); font-size: 9px; }
.trade-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 10px 12px 8px; }
.trade-actions button, .submit-row button { min-height: 42px; border: 0; border-radius: 8px; color: #fff; font-size: 13px; font-weight: 900; }
.trade-actions button { display: flex; align-items: center; justify-content: center; gap: 7px; }
.buy { background: var(--up); }.sell { background: var(--down); }
button:disabled { opacity: .38; }
.terminal-more { width: 100%; min-height: 38px; display: flex; align-items: center; gap: 7px; padding: 0 12px; border: 0; border-top: 1px solid var(--hairline); background: var(--surface-raised); color: var(--text-2); font-size: 11px; text-align: left; }
.terminal-more span { flex: 1; }.terminal-more strong { color: var(--text); font-size: 11px; }
.unavailable-row { width: 100%; min-height: 50px; display: flex; align-items: center; gap: 8px; padding: 0 12px; border: 0; background: transparent; color: var(--text-2); text-align: left; }
.unavailable-row span { flex: 1; }
.trade-popup{width:100%;max-height:calc(88vh - var(--safe-area-top, 0px));background:var(--bg-elevated);color:var(--text)}.sheet-body { max-height:calc(88vh - var(--safe-area-top, 0px)); overflow-y:auto; padding:18px 14px calc(22px + var(--safe-area-bottom)); }
.sheet-quote { display: flex; align-items: center; justify-content: space-between; padding: 4px 0 12px; }
.sheet-quote > div { display: flex; align-items: baseline; gap: 9px; }.sheet-quote span { font-size: 14px; font-weight: 900; }.sheet-quote strong { font-size: 20px; font-variant-numeric: tabular-nums; }
.sheet-quote button { border: 0; background: transparent; color: var(--text-2); font-size: 11px; }
.segmented, .dual-segment { display: grid; padding: 3px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-deep); }
.segmented { grid-template-columns: repeat(3, 1fr); margin-bottom: 14px; }
.dual-segment { grid-template-columns: 1fr 1fr; margin-bottom: 10px; }
.segmented button, .dual-segment button { min-height: 34px; border: 0; border-radius: 6px; background: transparent; color: var(--text-3); font-size: 12px; font-weight: 800; }
.segmented button.active, .dual-segment button.active { color: var(--text); background: var(--surface-raised-2); }
.segmented small { margin-left: 4px; color: var(--accent); }
.ticket-account { width: 100%; min-height: 48px; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; padding: 0 11px; margin-bottom: 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-raised); color: var(--text-2); font-size: 11px; text-align: left; }
.ticket-account strong { overflow: hidden; color: var(--text); text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.order-type { margin-top: 2px; }
.ticket-field { display: block; margin: 10px 0; }.ticket-field > span { display: block; margin-bottom: 6px; color: var(--text-2); font-size: 11px; font-weight: 700; }
.ticket-field > div { min-height: 44px; display: flex; align-items: center; padding: 0 11px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-raised); }
.ticket-field input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font-size: 17px; font-weight: 800; font-variant-numeric: tabular-nums; }
.ticket-field b { color: var(--text-3); font-size: 10px; }
.amount-presets { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }.amount-presets button { min-height: 30px; border: 1px solid var(--border); border-radius: 6px; background: transparent; color: var(--text-2); font-size: 11px; }
.leverage-row { display: grid; grid-template-columns: 1fr 1.4fr; gap: 9px; align-items: end; }.margin-mode { margin-bottom: 10px; }.notional-line { margin: -3px 0 10px; color: var(--text-3); font-size: 10px; }
.risk-orders { margin: 12px 0; border-top: 1px solid var(--hairline); border-bottom: 1px solid var(--hairline); }.risk-orders summary { padding: 12px 0; color: var(--text-2); font-size: 12px; font-weight: 800; cursor: pointer; }.risk-orders summary small { margin-left: 4px; color: var(--text-3); }.risk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.live-warning { display: flex; gap: 7px; align-items: flex-start; margin: 10px 0; padding: 9px 10px; border: 1px solid color-mix(in srgb, var(--warn) 30%, var(--border)); border-radius: 8px; color: var(--warn); background: var(--warn-soft); font-size: 10px; line-height: 1.45; }
.submit-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }.submit-row.single { grid-template-columns: 1fr; }
.trade-list { display: grid; gap: 8px; }.position-item, .history-item { border: 1px solid var(--border); border-radius: 8px; background: var(--surface-raised); }
.position-item { padding: 11px; }.position-title { display: flex; justify-content: space-between; margin-bottom: 10px; }.position-title > div { display: flex; gap: 8px; }.position-title small { color: var(--text-3); }.position-title span small{font-size:9px}.up { color: var(--up) !important; }.down { color: var(--down) !important; }
.position-data { display: grid; grid-template-columns: .8fr 1.6fr 1fr 1fr; gap: 6px; color: var(--text-3); font-size: 10px; }.position-data span { display: flex; flex-direction: column; gap: 3px; min-width:0; }.position-data b { overflow:hidden;color: var(--text); font-size: 11px;text-overflow:ellipsis;white-space:nowrap; }
.spot-position-data{grid-template-columns:repeat(3,minmax(0,1fr))}
.position-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.position-actions .protect-position{grid-column:1/-1}.close-position,.protect-position{width:100%;min-height:32px;border-radius:6px;font-size:11px;font-weight:800}.close-position{border:1px solid color-mix(in srgb,var(--down) 32%,var(--border));color:var(--down);background:var(--down-soft)}.close-position.limit-close{background:transparent}.protect-position{border:1px solid color-mix(in srgb,var(--accent) 34%,var(--border));color:var(--accent);background:var(--accent-soft)}
.history-item { padding: 11px; }.history-item header { display:flex;align-items:flex-start;justify-content:space-between;gap:10px }.history-item header>div{display:flex;align-items:center;gap:7px}.history-item header>div:last-child{flex-direction:column;align-items:flex-end;gap:2px}.history-item header span{padding:2px 6px;border-radius:4px;background:var(--surface-deep);font-size:10px;font-weight:800}.history-item small,.history-item time { color: var(--text-3); font-size: 10px; }.history-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:11px;padding-top:10px;border-top:1px solid var(--hairline)}.history-metrics span{display:flex;min-width:0;flex-direction:column;gap:3px}.history-metrics b{overflow:hidden;color:var(--text);font-size:11px;font-variant-numeric:tabular-nums;text-overflow:ellipsis;white-space:nowrap}.history-error{margin:9px 0 0;color:var(--down);font-size:10px}.cancel-order{width:100%;min-height:30px;margin-top:9px;border:1px solid var(--border);border-radius:6px;background:transparent;color:var(--text-2)}
.activity-pagination{grid-column:1/-1;margin-top:6px}
.protection-popup{background:var(--bg-elevated)}.protection-sheet{padding:18px 18px calc(20px + var(--safe-area-bottom,0px));color:var(--text)}.protection-sheet>header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.protection-sheet>header>div{display:flex;flex-direction:column;gap:4px}.protection-sheet>header strong{font-size:17px}.protection-sheet>header small{color:var(--text-3);font-size:11px}.protection-sheet>header button{border:0;background:transparent;color:var(--text-2);font-size:18px}.protection-orders{display:grid;gap:7px;margin-top:16px}.protection-orders article{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:10px;padding:10px 11px;border-radius:9px;background:var(--surface-raised)}.protection-orders span{color:var(--text-2);font-size:11px}.protection-orders strong{font-size:12px}.protection-orders button{border:0;background:transparent;color:var(--down);font-size:11px}.protection-empty{margin:18px 0;color:var(--text-3);font-size:12px;text-align:center}.protection-form{display:grid;grid-template-columns:1fr auto;gap:10px;margin-top:16px;padding-top:16px;border-top:1px solid var(--border)}.protection-form .order-kind{grid-column:1/-1}.protection-form .ticket-field{margin:0}.save-protection{min-width:72px;border:0;border-radius:8px;background:var(--accent);color:var(--text-on-accent);font-size:12px;font-weight:750}.save-protection:disabled{opacity:.4}
.close-size-kind{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:18px;padding:3px;border:1px solid var(--border);border-radius:8px;background:var(--surface-deep)}.close-size-kind button{min-height:36px;border:0;border-radius:6px;background:transparent;color:var(--text-3);font-size:11px;font-weight:700}.close-size-kind button.active{background:var(--surface-raised);color:var(--text);box-shadow:0 1px 4px color-mix(in srgb,var(--text) 9%,transparent)}.close-sheet>.ticket-field{margin-top:12px}.close-summary{display:grid;grid-template-columns:1fr auto;gap:4px 12px;margin-top:12px;color:var(--text-3);font-size:11px}.close-summary strong{color:var(--text);font-variant-numeric:tabular-nums}.close-summary small{grid-column:1/-1;color:var(--text-3)}.close-error{margin:10px 0 0;color:var(--down);font-size:11px;line-height:1.45}.submit-close{width:100%;min-height:44px;margin-top:12px;border:0;border-radius:8px;background:var(--down);color:#fff;font-size:13px;font-weight:800}.submit-close:disabled{opacity:.4}
@media (min-width: 720px) { .trade-terminal { max-width: 720px; margin-left: auto; margin-right: auto; } }
.segmented{display:flex;overflow-x:auto;gap:4px}.segmented button{flex:0 0 auto;padding:0 10px}.data-error{color:var(--down);font-size:12px}.ticket-account strong{white-space:normal}.position-title{gap:8px;flex-wrap:wrap}.position-title>div{flex-wrap:wrap}.trade-list>p{font-size:12px;color:var(--text-3)}
</style>

<style scoped>
.trade-terminal { margin-top: 16px; border-top-color: var(--v2-line); }
.terminal-head { min-height: 52px; padding: 10px 12px; }
.terminal-head .eyebrow { font-size: 11px; font-weight: 400; text-transform: none; letter-spacing: 0; }
.terminal-head strong { font-size: 16px; font-weight: 500; }
.account-link { font-weight: 500; }
.account-link .status-dot.online { box-shadow: none; }
.compact-select, .compact-leverage { border: 1px solid var(--v2-line); border-radius: 8px; background: var(--v2-surface); }
.compact-select-trigger { border-radius: 8px; }
.compact-select-trigger[aria-expanded='true'] { border-color: var(--v2-brand); box-shadow: none; }
.order-kind { gap: 4px; padding: 4px; border-radius: 10px; background: var(--v2-surface); }
.order-kind button { min-height: 40px; border-radius: 7px; font-weight: 500; }
.order-kind button.active { background: color-mix(in srgb,var(--v2-brand) 10%,var(--v2-surface)); color: var(--v2-brand-strong); box-shadow: none; }
.dual-segment button.active { background: color-mix(in srgb,var(--v2-brand) 10%,var(--v2-surface)); color: var(--v2-brand-strong); box-shadow: none; }
.side-input-mode { border-radius: 9px; background: var(--v2-surface); }
.trade-actions button, .submit-row button { font-weight: 600; }
.inline-activity .segmented button { font-weight: 500; }
</style>

<style scoped>
.credential-option{display:flex;align-items:center;gap:10px;max-width:100%;font-size:14px}.credential-option .exchange-logo{flex-shrink:0}
.trade-terminal{margin:12px 0 0;border-radius:0;border-left:0;border-right:0;background:var(--v2-bg)}
.inline-ticket{padding:14px}.inline-activity{margin-top:12px;padding:10px 14px 16px;border-top:1px solid var(--v2-line)}
.terminal-head{padding:12px 14px}.account-link span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ticket-mode{display:flex;gap:8px;margin-bottom:12px}.ticket-mode .dual-segment{flex:1;margin:0;border:0;min-width:0}
.compact-select,.compact-leverage{display:flex;align-items:center;background:var(--v2-surface-2);border-radius:6px}.compact-select{position:relative;min-width:88px}
.compact-select-trigger{width:100%;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 11px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--v2-text);font-size:12px}.compact-select-trigger[aria-expanded=true]{border-color:var(--v2-brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--v2-brand) 13%,transparent)}.compact-select-trigger .van-icon{color:var(--v2-muted);font-size:13px}.compact-select-menu{position:absolute;z-index:35;top:calc(100% + 6px);right:0;min-width:132px;padding:5px;border:1px solid var(--v2-line);border-radius:10px;background:var(--v2-surface);box-shadow:0 12px 30px color-mix(in srgb,#000 30%,transparent)}.compact-select-menu button{width:100%;min-height:40px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:0 10px;border:0;border-radius:7px;background:transparent;color:var(--v2-text);font-size:12px;text-align:left}.compact-select-menu button.active{background:color-mix(in srgb,var(--v2-brand) 13%,var(--v2-surface-2));color:var(--v2-text)}.compact-select-menu .van-icon{color:var(--v2-brand);font-size:14px}
.compact-leverage{padding:0 8px;width:64px}.compact-leverage input{min-width:0;width:100%;border:0;background:none;color:var(--v2-text);font-size:13px}.compact-leverage b{font-size:11px;color:var(--v2-muted)}
.direct-orders{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.direct-order{display:grid;align-content:end;gap:8px;min-width:0}.direct-order .submit-row small{margin-left:7px;font-size:12px;font-weight:600}.side-balance{display:flex;flex-direction:column;gap:3px;min-width:0;color:var(--v2-muted);font-size:11px}.side-balance strong{overflow:hidden;color:var(--v2-text);font-variant-numeric:tabular-nums;text-overflow:ellipsis;white-space:nowrap}
.side-input-mode{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;border:1px solid var(--v2-line);border-radius:7px;background:var(--v2-surface-2)}.side-input-mode button{min-width:0;min-height:30px;padding:0 4px;border:0;border-radius:5px;background:transparent;color:var(--v2-muted);font-size:11px}.side-input-mode.buy button.active{background:color-mix(in srgb,var(--v2-green) 18%,var(--v2-surface));color:var(--v2-green)}.side-input-mode.sell button.active{background:color-mix(in srgb,var(--v2-red) 18%,var(--v2-surface));color:var(--v2-red)}
.order-kind{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:4px;padding:3px;border:1px solid var(--v2-line);border-radius:8px;background:var(--v2-surface-2)}.order-kind button{min-height:38px;border:0;border-radius:6px;background:transparent;color:var(--v2-muted);font-size:13px;font-weight:700}.order-kind button.active{background:var(--v2-surface);color:var(--v2-text);box-shadow:0 1px 4px color-mix(in srgb,var(--v2-text) 9%,transparent)}
.order-type-select{display:flex;align-items:center;padding:0 12px;background:var(--v2-surface-2);border:1px solid var(--v2-line);border-radius:7px}.order-type-select select{width:100%;appearance:none;min-height:42px;background:none;color:var(--v2-text);border:0;font-size:13px}
.market-price-row,.ticket-balance{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--v2-muted);padding:12px 0}
.market-price-row b,.ticket-balance strong{color:var(--v2-text);font-variant-numeric:tabular-nums}.market-price-row small,.ticket-balance small{font-size:10px}
.ticket-balance strong{margin-left:auto}
.liquidity-snapshot{margin:4px 0 12px;padding:11px;border:1px solid var(--v2-line);border-radius:10px;background:transparent}
.liquidity-snapshot>header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.liquidity-snapshot>header>div{display:flex;align-items:center;gap:7px}.liquidity-snapshot>header .liquidity-status{width:6px;height:6px;border-radius:50%;background:var(--v2-green)}.liquidity-snapshot>header .liquidity-status.stale{background:var(--v2-orange)}.liquidity-snapshot>header strong{font-size:11px;font-weight:600}.liquidity-snapshot>header button{width:28px;height:28px;display:grid;place-items:center;border:1px solid var(--v2-line);border-radius:50%;background:var(--v2-surface-2);color:var(--v2-muted)}.liquidity-snapshot>header button:disabled{opacity:.55}.liquidity-snapshot>header button .van-icon{font-size:13px}.liquidity-snapshot .spinning{animation:liquidity-spin .8s linear infinite}
.liquidity-body{display:grid;gap:6px}.depth-mid{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:7px 8px;border-radius:6px;background:var(--v2-surface-2)}.depth-mid strong{color:var(--v2-text);font-size:15px;font-variant-numeric:tabular-nums}.depth-mid span{color:var(--v2-muted);font-size:9px}.depth-columns{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0}.depth-side{display:grid;min-width:0;gap:1px}.depth-side.bids{padding-right:6px}.depth-side.asks{padding-left:6px;border-left:1px solid var(--v2-line)}.depth-side>header{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0;padding:0 4px 4px}.depth-side>header b{font-size:10px}.depth-side.asks>header b{color:var(--v2-red)}.depth-side.bids>header b{color:var(--v2-green)}.depth-side>header span{overflow:hidden;color:var(--v2-muted);font-size:8px;text-overflow:ellipsis;white-space:nowrap}.depth-row{position:relative;display:grid;align-items:center;column-gap:5px;min-height:24px;padding:0 4px;overflow:hidden;border-radius:3px;font-size:9px;font-variant-numeric:tabular-nums}.depth-row.bid{grid-template-columns:minmax(0,.58fr) minmax(0,1fr)}.depth-row.ask{grid-template-columns:minmax(0,1fr) minmax(0,.58fr)}.depth-row i{position:absolute;z-index:0;top:1px;bottom:1px;transition:width .28s ease-out}.depth-row.bid i{right:0;border-radius:3px 0 0 3px;background:color-mix(in srgb,var(--v2-green) 12%,transparent)}.depth-row.ask i{left:0;border-radius:0 3px 3px 0;background:color-mix(in srgb,var(--v2-red) 11%,transparent)}.depth-row b,.depth-row span{position:relative;z-index:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.depth-row b{font-weight:650}.depth-row.ask b{color:var(--v2-red);text-align:left}.depth-row.bid b{color:var(--v2-green);text-align:right}.depth-row.ask span{color:var(--v2-text);text-align:right}.depth-row.bid span{color:var(--v2-text);text-align:left}.liquidity-pressure{height:4px;overflow:hidden;margin-top:3px;border-radius:999px;background:var(--v2-red)}.liquidity-pressure i{display:block;height:100%;background:var(--v2-green);transition:width .32s ease-out}.liquidity-body>p{display:flex;justify-content:space-between;margin:0;color:var(--v2-muted);font-size:9px}.liquidity-state{margin:0;padding:5px 0;color:var(--v2-muted);font-size:10px;text-align:center}
.depth-mid strong{font-family:var(--font-display);font-optical-sizing:auto}
.liquidity-pressure{position:relative;height:7px;overflow:visible;margin:6px 4px 3px;background:color-mix(in srgb,var(--v2-red) 88%,white);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--v2-red) 18%,transparent)}
.liquidity-pressure i{border-radius:999px 0 0 999px;background:color-mix(in srgb,var(--v2-green) 92%,white)}
.liquidity-pressure b{position:absolute;z-index:1;top:50%;width:14px;height:14px;border:2px solid var(--v2-surface);border-radius:50%;background:linear-gradient(90deg,var(--v2-green) 0 50%,var(--v2-red) 50% 100%);box-shadow:0 1px 4px rgba(20,28,24,.2);transform:translate(-50%,-50%);transition:left .32s ease-out,box-shadow .32s ease-out}
.liquidity-pressure b::after{content:'';position:absolute;inset:50% auto auto 50%;width:4px;height:4px;border-radius:50%;background:var(--v2-surface);box-shadow:0 0 0 1px color-mix(in srgb,var(--v2-text) 15%,transparent);transform:translate(-50%,-50%)}
.liquidity-pressure b.is-bid{box-shadow:0 1px 4px rgba(20,28,24,.18),0 0 0 3px color-mix(in srgb,var(--v2-green) 12%,transparent)}
.liquidity-pressure b.is-ask{box-shadow:0 1px 4px rgba(20,28,24,.18),0 0 0 3px color-mix(in srgb,var(--v2-red) 11%,transparent)}
.liquidity-body>p{margin:0 4px}
.liquidity-snapshot>header i.connecting{background:var(--v2-muted)}
.liquidity-snapshot>header i.fallback,.liquidity-snapshot>header i.stale{background:var(--v2-orange)}
@keyframes liquidity-spin{to{transform:rotate(360deg)}}
.ticket-options{display:flex;align-items:center;gap:12px;margin:10px 0 16px;font-size:12px}
.ticket-notice{margin:10px 0 0;font-size:10px;line-height:1.6;color:var(--v2-muted)}
.inline-activity .segmented{border:0;border-bottom:1px solid var(--v2-line);border-radius:0;background:none;margin-bottom:12px;padding:0}
.inline-activity .segmented button{padding:0 9px;white-space:nowrap;font-weight:600}.inline-activity .segmented small{font-size:10px;margin-left:4px;color:var(--v2-muted)}
.risk-grid .ticket-field{min-width:0}.ticket-field input{font-size:18px;font-weight:600}.submit-row button{min-height:44px}
.side-amount{margin:0}.side-amount>span{min-height:16px;margin-bottom:5px}.side-amount>div{min-height:42px;padding:0 9px}.side-amount input{font-size:15px}.side-amount b{max-width:54px;overflow:hidden;text-overflow:ellipsis}.activity-loading{min-height:96px;display:grid;place-items:center;color:var(--v2-muted)}
@media(max-width:420px){.position-data{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:10px}}
</style>

<style scoped>.dual-segment button.active{background:color-mix(in srgb,var(--v2-brand) 10%,var(--v2-surface));color:var(--v2-brand-strong);box-shadow:none}.segmented button.active{color:var(--v2-brand-strong);background:color-mix(in srgb,var(--v2-brand) 10%,var(--v2-surface));box-shadow:none;border-radius:6px}.segmented button{min-height:44px;font-weight:500}.terminal-head{gap:10px}.terminal-head .eyebrow{font-weight:400;text-transform:none;letter-spacing:0}.terminal-head strong{font-weight:500}.account-link{max-width:65%;font-weight:500}</style>

<style scoped>
@media (max-width: 430px) {
  .trade-terminal { margin-top: 8px; }
  .terminal-head { min-height: 44px; padding: 8px 12px; }
  .inline-ticket { padding: 10px 12px; }
  .ticket-mode { gap: 6px; margin-bottom: 8px; }
  .compact-select { min-width: 76px; }
  .compact-select-trigger { min-height: 36px; padding-inline: 8px; }
  .compact-leverage { width: 56px; padding-inline: 7px; }
  .order-kind button { min-height: 34px; }
  .market-price-row, .ticket-balance { padding: 8px 0; }
  .liquidity-snapshot { margin: 2px 0 8px; padding: 8px; }
  .liquidity-snapshot > header { margin-bottom: 6px; }
  .depth-mid { padding: 5px 7px; }
  .depth-row { min-height: 21px; }
  .inline-activity { margin-top: 8px; padding: 8px 12px 12px; }
  .segmented button { min-height: 36px; }
}
</style>

<style>

</style>

<style scoped src="./chart-trade-workspace.css"></style>
