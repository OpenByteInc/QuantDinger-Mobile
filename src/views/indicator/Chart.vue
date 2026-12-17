<template>
  <div class="terminal-page" :class="{expanded}">
    <section class="market-head" :class="{'stock-market':isStockMarket}">
      <WorkspaceHeader class="chart-header" :title="t('v2.nav.indicator')">
        <template v-if="expanded" #leading><button class="workspace-header-action" :aria-label="t('audit.exitFullscreen')" @click="expanded=false"><van-icon name="arrow-left"/></button></template>
        <template v-if="expanded" #title><button class="symbol" @click="symbolPickerOpen=true"><span class="symbol-copy"><strong>{{ form.symbol }}</strong><small v-if="stockName" :title="stockName">{{ stockName }}</small></span><van-icon name="arrow-down"/></button></template>
        <template #actions>
          <button v-if="!expanded" class="workspace-header-action chart-toggle" :aria-label="t(chartCollapsed?'chart_workspace.expandChart':'chart_workspace.collapseChart')" :title="t(chartCollapsed?'chart_workspace.expandChart':'chart_workspace.collapseChart')" :aria-expanded="!chartCollapsed" aria-controls="indicator-chart-workspace" @click="chartCollapsed=!chartCollapsed"><van-icon :name="chartCollapsed?'arrow-down':'arrow-up'"/></button>
          <button v-if="!expanded" class="workspace-header-action" :aria-label="t('audit.fullscreen')" @click="expanded=true"><van-icon name="expand-o"/></button>
          <button class="workspace-header-action" :class="{refreshing:chartRefreshing}" :aria-label="t('common.refresh')" :disabled="loading || chartRefreshing" @click="loadChart()"><van-icon name="replay"/></button>
        </template>
      </WorkspaceHeader>
      <div v-if="!expanded" class="instrument">
        <button class="symbol" @click="symbolPickerOpen=true">
          <AssetLogo :asset="form" />
          <span class="symbol-copy"><strong>{{ form.symbol }}</strong><small v-if="stockName">{{ stockName }}</small></span>
          <van-icon name="arrow-down"/>
        </button>
        <button v-if="form.market.toLowerCase()==='crypto'" class="source" :aria-label="sourceLabel" :title="sourceLabel" @click="sourceOpen=true"><ExchangeLogo :exchange="form.exchangeId" :size="20" aria-hidden="true"/><span class="source-copy"><b>{{ EXCHANGE_BRANDS[form.exchangeId]?.name || form.exchangeId }}</b><small>{{ t(form.marketType==='swap'?'chart_trade.swap':'chart_trade.spot') }}</small></span><van-icon name="arrow-down"/></button>
      </div>
      <div class="quote-overview">
        <div class="quote" :class="change > 0 ? 'up' : change < 0 ? 'down' : ''"><strong><RollingNumber :text="price(latestPrice)" :value="latestPrice" :context-key="streamContext"/></strong><span><RollingNumber :text="change===null?'—':`${change>0?'+':''}${change.toFixed(2)}%`" :value="change" :context-key="streamContext"/></span></div>
        <small v-if="chartData?.chart_stream" class="chart-source" :class="{'is-streaming':brokerLive}">{{ t('brokerAccounts.forthright.depth.'+(brokerLive?'stream':'snapshot')) }}</small>
      </div>
      <div class="quote-details">
        <dl class="candle-facts"><div><dt :aria-label="t('chart_workspace.high')" :title="t('chart_workspace.high')"><van-icon name="arrow-up" aria-hidden="true"/></dt><dd>{{ price(latestCandle?.high) }}</dd></div><div><dt :aria-label="t('chart_workspace.low')" :title="t('chart_workspace.low')"><van-icon name="arrow-down" aria-hidden="true"/></dt><dd>{{ price(latestCandle?.low) }}</dd></div></dl>
        <small>{{ t('chart_workspace.candleChange', { timeframe: form.timeframe }) }}</small>
      </div>
    </section>
    <div id="indicator-chart-workspace" v-show="chartVisible" class="chart-workspace">
    <div class="timeframes" role="group" :aria-label="t('trading.timeframe')">
      <button v-for="time in mainPeriods" :key="time" type="button" :class="{active:form.timeframe===time}" :aria-pressed="form.timeframe===time" @click="form.timeframe=time;loadChart()">{{ time }}</button>
      <button type="button" :class="{active:!mainPeriods.includes(form.timeframe)}" :aria-label="t('common.more') + ' · ' + t('trading.timeframe')" :aria-expanded="periodSheet" @click="periodSheet=true">
        <span v-if="!mainPeriods.includes(form.timeframe)">{{ form.timeframe }}</span>
        <van-icon :name="mainPeriods.includes(form.timeframe) ? 'ellipsis' : 'arrow-down'" />
      </button>
    </div>
    <div class="indicator-select"><button class="indicator-button" @click="indicatorSheetOpen=true"><span>{{ selectedIndicator?.name || t('indicator_chart.choose_indicator') }}</span><van-icon name="arrow-down"/></button><button class="chart-type-button" :aria-label="`${t('indicator_chart.chart_type')}: ${selectedChartTypeLabel}`" :title="`${t('indicator_chart.chart_type')}: ${selectedChartTypeLabel}`" @click="chartTypeSheetOpen=true"><van-icon name="bar-chart-o"/></button><button v-if="parameters.length" class="parameter-button" :aria-label="t('indicator_chart.parameters')" @click="paramsOpen=true"><van-icon name="setting-o"/><b>{{ parameters.length }}</b></button></div>
    <div class="chart-area" :class="{'futures-empty':form.market==='Futures'&&!chartData?.candles?.length&&!expanded}">
      <MarketChart ref="marketChart" animate-price :data="chartData" :market="form.market" :symbol="form.symbol" :main="mainIndicator" :lower="lowerIndicator" :chart-type="chartType" :expanded="expanded" :context="{...form,instrumentId:selectedInstrumentId}" :loading="loading || displayedChartContext!==snapshotContext()" :active="chartVisible" @exit-dinger="selectChartType({value:'candle_solid'})"/>
      <div v-if="loading&&!chartData?.candles?.length" class="chart-placeholder"><van-skeleton title :row="8"/></div>
      <div v-else-if="error" class="chart-state"><p>{{ error }}</p><van-button size="small" @click="loadChart()">{{ t('common.retry') }}</van-button></div>
      <div v-else-if="!chartData?.candles?.length" class="chart-state"><p>{{ t('audit.noData') }}</p></div>
    </div>
    <div v-if="chartType!=='dinger'" class="indicator-tools"><div class="indicators"><button v-for="name in ['EMA','MA','BOLL','SAR','BBI','SMA']" :key="name" :aria-pressed="mainIndicator===name" :class="{active:mainIndicator===name}" @click="mainIndicator=mainIndicator===name?'':name">{{ name }}</button><i/><button v-for="name in ['RSI','MACD','KDJ','CCI','WR','OBV','DMI','ROC','MTM','TRIX']" :key="name" :aria-pressed="lowerIndicator===name" :class="{active:lowerIndicator===name}" @click="lowerIndicator=lowerIndicator===name?'':name">{{ name }}</button></div><button class="more-indicators" @click="$router.push('/market/all?asset_type=indicator')">+ {{ t('v2.nav.indicator') }}</button></div>
    </div>
    <div v-if="chartData?.candles?.length" class="signal-summary"><span><i :class="signalTone"/>{{ signalLabel }}</span><small v-if="updated" class="updated">{{ t('audit.updated',{time:new Date(updated).toLocaleTimeString()}) }}</small><button @click="openAi">{{ t('v2.indicator.aiExplain') }} <van-icon name="arrow"/></button></div>
    <van-popup v-model:show="tradeSheet" class="order-sheet" position="bottom" :close-on-click-overlay="!tradePanel?.submitting" round teleport="body" :lazy-render="false" safe-area-inset-bottom>
      <h2>{{ form.symbol }}<button type="button" :aria-label="t('common.close')" :disabled="tradePanel?.submitting" @click="tradeSheet=false"><van-icon name="cross"/></button></h2>
      <section v-if="tradeSheet" ref="tradeSection" class="trade-section">
        <ChartTradePanel v-if="tradeProductReady" ref="tradePanel" :source-exchange="form.exchangeId" :source-type="form.marketType"
          :initial-side="orderSide" @side-change="orderSide=$event" :market="form.market" :symbol="form.symbol" :chart-price="latestPrice" :product="selectedProduct" @context-change="onTradeContextChange" @contract-change="selectSymbol({market:'Futures',symbol:$event})"/>
        <van-loading v-else />
      </section>
    </van-popup>
    <footer :class="expanded ? 'fullscreen-actions' : 'order-actions'">
      <button v-if="expanded" class="chart-research" @click="openAi"><van-icon name="chat-o"/><span>{{ t('v2.nav.research') }}</span></button>
      <button class="trade-entry buy" :disabled="!canEnterOrder" @click="openTrade('buy')">{{ t('chart_trade.buy') }}</button>
      <button class="trade-entry sell" :disabled="!canEnterOrder" @click="openTrade('sell')">{{ t('chart_trade.sell') }}</button>
    </footer>
    <van-popup v-model:show="indicatorSheetOpen" class="indicator-picker" position="bottom" round closeable teleport="body">
      <div class="indicator-picker-head"><h3>{{ t('indicator_chart.choose_indicator') }}</h3></div>
      <van-search v-model="indicatorQuery" :placeholder="t('common.search')" clearable/>
      <div class="indicator-picker-list">
        <button v-for="item in filteredIndicators" :key="item.id" type="button" :class="{selected:Number(item.id)===form.indicatorId}" @click="selectIndicator({indicatorId:Number(item.id)})">
          <span><strong>{{ item.name }}</strong><small v-if="item.description">{{ item.description }}</small></span>
          <van-icon :name="Number(item.id)===form.indicatorId?'success':'arrow'"/>
        </button>
        <van-empty v-if="!filteredIndicators.length" :description="t('audit.noIndicators')"/>
      </div>
      <button type="button" class="browse-indicators" @click="router.push('/market/all?asset_type=indicator');indicatorSheetOpen=false">{{ t('audit.browseIndicators') }} <van-icon name="arrow"/></button>
    </van-popup>
    <van-popup v-model:show="paramsOpen" class="chart-sheet params-sheet" teleport="body" position="bottom" round closeable :aria-label="t('indicator_chart.parameters')">
      <header class="params-head"><h3>{{ t('indicator_chart.parameters') }}</h3></header>
      <div class="params">
        <label v-for="param in parameters" :key="param.name">
          <span>{{ parameterLabel(param) }}</span>
          <van-switch v-if="param.type==='bool'" v-model="form.params[param.name]" size="22"/>
          <select v-else-if="parameterOptions(param).length" v-model="form.params[param.name]"><option v-for="option in parameterOptions(param)" :key="option.value" :value="option.value">{{ option.label }}</option></select>
          <input v-else v-model="form.params[param.name]" :type="isNumeric(param)?'number':'text'" :min="param.min" :max="param.max" :step="param.step || 'any'"/>
        </label>
      </div>
      <footer class="params-actions"><van-button block type="primary" @click="paramsOpen=false;loadChart()">{{ t('common.confirm') }}</van-button></footer>
    </van-popup>
    <van-action-sheet v-model:show="periodSheet" class="chart-sheet" teleport="body" :title="t('trading.timeframe')" :actions="otherPeriods" :cancel-text="t('common.cancel')" @select="selectPeriod"/>
    <van-action-sheet v-model:show="sourceOpen" class="chart-sheet" teleport="body" :title="t('audit.source')" :actions="sourceActions" :cancel-text="t('common.cancel')" @select="selectSource"/>
    <van-action-sheet v-model:show="chartTypeSheetOpen" class="chart-sheet" teleport="body" :title="t('indicator_chart.chart_type')" :actions="chartTypeActions" :cancel-text="t('common.cancel')" @select="selectChartType"/>
    <SymbolPicker v-model:show="symbolPickerOpen" :title="t('indicator_chart.choose_symbol')" :auto-add="true" :default-market="form.market" :exchange-id="form.exchangeId" :market-type="form.marketType" :selected-symbol="form.symbol" @pick="selectSymbol"/>
  </div>
</template>
<script setup>
import { computed, onMounted, onActivated, onDeactivated, onBeforeUnmount, reactive, ref, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute,useRouter } from 'vue-router'
import { EXCHANGE_BRANDS } from '@/constants/exchanges'
import { indicatorApi,klineApi,watchlistApi,getBaseUrl } from '@/api'
import { subscribeChart } from '@/utils/brokerChartStream'
import MarketChart from '@/components/MarketChart.vue'
import RollingNumber from '@/components/RollingNumber.vue'
import WorkspaceHeader from '@/components/WorkspaceHeader.vue'
import ExchangeLogo from '@/components/ExchangeLogo.vue'
import AssetLogo from '@/components/AssetLogo.vue'
import { isCryptoProduct } from '@/utils/tradeOrder'
import ChartTradePanel from '@/components/ChartTradePanel.vue'
import SymbolPicker from '@/components/SymbolPicker.vue'
import ExchangeKlineWs from '@/utils/exchangeWs'
import { toCandles } from '@/utils/chartData'
import { CHART_EXCHANGES, cryptoSource, chartTimeframe, mergeStreamBar, streamIsFresh, reconcileChartSnapshot } from '@/utils/chartStream'
import { PRICE_CHART_TYPES, normalizePriceChartType } from '@/utils/priceChartTypes'
import { formatFuturesPrice } from '@/utils/futuresPricePrecision'
import { useQuickTradeStore, useWatchlistStore } from '@/stores'
import { findStockDisplayName } from '@/utils/stockDisplayName'
defineOptions({name:'IndicatorChart'})
const {t,te,locale}=useI18n();const route=useRoute();const router=useRouter()
const quickTradeStore=useQuickTradeStore()
const CHART_SNAPSHOT_KEY='quantdinger.mobile.chartSnapshots.v1'
const CHART_SNAPSHOT_TTL=30*60*1000
function readChartSnapshot(context){
 try{
  const entries=JSON.parse(localStorage.getItem(CHART_SNAPSHOT_KEY)||'[]')
  const item=Array.isArray(entries)?entries.find(entry=>entry?.context===context):null
  if(!item||item.data?.server_feed||item.data?.chart_stream)return null
  return Date.now()-Number(item.savedAt||0)<CHART_SNAPSHOT_TTL?item:null
 }catch{return null}
}
function writeChartSnapshot(context,data,updated){
 try{
  const previous=JSON.parse(localStorage.getItem(CHART_SNAPSHOT_KEY)||'[]')
  const entries=(Array.isArray(previous)?previous:[]).filter(entry=>entry?.context!==context&&!entry?.data?.server_feed&&!entry?.data?.chart_stream&&Date.now()-Number(entry?.savedAt||0)<CHART_SNAPSHOT_TTL)
  if(!data.server_feed&&!data.chart_stream)entries.unshift({context,data,updated,savedAt:Date.now()})
  localStorage.setItem(CHART_SNAPSHOT_KEY,JSON.stringify(entries.slice(0,3)))
 }catch{}
}
const signalLabel=computed(()=>{const signal=chartData.value?.latest_signal;const raw=signal?.name||signal?.type;if(!raw)return t('indicator_chart.no_signal');const key=String(raw).toLowerCase();if(['buy','long','up','sell','short','down'].includes(key))return t(['buy','long','up'].includes(key)?'indicator_chart.signal_buy':'indicator_chart.signal_sell');return raw})
const signalTone=computed(()=>{const signal=chartData.value?.latest_signal;const key=String(signal?.name||signal?.type||'').toLowerCase();return ['buy','long','up'].includes(key)?'up':['sell','short','down'].includes(key)?'down':''})
const initialMarket = String(route.query.market || 'Crypto')
const form = reactive({
  market: initialMarket, symbol: String(route.query.symbol || 'BTC/USDT'),
  timeframe: chartTimeframe(route.query.timeframe),
  ...cryptoSource(initialMarket.toLowerCase() === 'crypto' ? route.query : {}, {
    exchangeId: quickTradeStore.exchangeId,
    marketType: quickTradeStore.marketType
  }),
  indicatorId: 0, params: {}
})
const sourceLabel=computed(()=>`${t('audit.source')}: ${EXCHANGE_BRANDS[form.exchangeId]?.name || form.exchangeId} · ${t(form.marketType==='swap'?'chart_trade.swap':'chart_trade.spot')}`)
const watchlistStore=useWatchlistStore(),pickedStock=ref(null),stockSearchResults=ref([])
const isStockMarket=computed(()=>['usstock','hkstock','cnstock'].includes(form.market.toLowerCase()))
const stockName=computed(()=>findStockDisplayName([pickedStock.value,...watchlistStore.items,...stockSearchResults.value],form.market,form.symbol))
watch(()=>[form.market,form.symbol],async ([market,symbol],previous,onCleanup)=>{
 let current=true
 onCleanup(()=>{current=false})
 stockSearchResults.value=[]
 if(!isStockMarket.value||stockName.value)return
 try{
  const result=await watchlistApi.search({market,keyword:symbol,limit:30})
  if(current)stockSearchResults.value=result.data||[]
 }catch{}
},{immediate:true})
const snapshotContext=()=>JSON.stringify([form.market,form.symbol,form.timeframe,form.exchangeId,form.marketType])
const initialSnapshot=readChartSnapshot(snapshotContext())
const selectedProduct=ref(null)
const tradeProductReady=ref(false)
let productRequest=0
watch(()=>[form.market,form.symbol,form.exchangeId,form.marketType],async ([market,symbol,exchange,marketType])=>{
 const current=++productRequest
 tradeProductReady.value=false
 if(market.toLowerCase()!=='crypto'){selectedProduct.value=null;tradeProductReady.value=true;return}
 try{
  const result=await watchlistApi.search({market:'Crypto',keyword:symbol,exchange_id:exchange,market_type:marketType,limit:30})
  if(current!==productRequest)return
  selectedProduct.value=(result.data||[]).find(item=>String(item.symbol).toUpperCase()===symbol.toUpperCase())||null
 }catch{if(current===productRequest)selectedProduct.value={product_type:'unavailable'}}
 finally{if(current===productRequest)tradeProductReady.value=true}
},{immediate:true})
const marketChart=ref(null)
const tradePanel=ref(null),tradeSection=ref(null)
const tradeSheet=ref(false)
const orderSide=ref('buy')
const canEnterOrder = computed(() => {
  if (!tradeProductReady.value || tradePanel.value?.submitting) return false
  const market = form.market.toLowerCase()
  return market === 'crypto' ? isCryptoProduct(selectedProduct.value) :
    ['usstock', 'hkstock'].includes(market) || form.market === 'Futures'
})
watch(() => [route.path, route.query.trade, tradeProductReady.value], ([path, trade, ready]) => {
  if (path !== '/indicators/chart' || trade !== '1' || !ready) return
  orderSide.value = 'buy'
  tradeSheet.value = true
  const query = { ...route.query }
  delete query.trade
  router.replace({ path, query })
}, { immediate: true })
async function openTrade(side){
 if(!canEnterOrder.value||!['buy','sell'].includes(side))return
 orderSide.value=side
 expanded.value=false
 tradeSheet.value=true
 await nextTick()
 if(!tradePanel.value?.canOpenOrder)return
 await tradePanel.value.openOrder(side)
 tradeSection.value?.scrollIntoView({block:'start',behavior:'instant'})
}
function handleChartKey(event){if(event.key==='Escape'&&expanded.value)expanded.value=false}
const selectedInstrumentId=computed(()=>{
 const product=selectedProduct.value
 if(form.market.toLowerCase()!=='crypto'||!product)return ''
 if(product.exchange_id&&String(product.exchange_id).toLowerCase()!==form.exchangeId.toLowerCase())return ''
 if(product.market_type&&String(product.market_type).toLowerCase()!==form.marketType.toLowerCase())return ''
 if(product.symbol&&String(product.symbol).toUpperCase()!==form.symbol.toUpperCase())return ''
 return String(product.instrument_id||'').trim()
})
const streamContext=computed(()=>JSON.stringify([form.market,form.symbol,form.timeframe,form.exchangeId,form.marketType,selectedInstrumentId.value]))
let stream=null,streamGeneration=0,lastTick=0,lastRecovery=0,pendingBar=null,pendingChartBar=null,chartFrame=null,streamFallbackTimer=null,pageActive=false,warmRequest=0
const chartData=ref(initialSnapshot?.data||null),displayedChartContext=ref(initialSnapshot?.context||''),loading=ref(false),chartRefreshing=ref(false),error=ref(''),indicators=ref([]),parameters=ref([]),updated=ref(Number(initialSnapshot?.updated||0)),indicatorSheetOpen=ref(false),indicatorQuery=ref(''),symbolPickerOpen=ref(false),paramsOpen=ref(false),expanded=ref(false),mainIndicator=ref('EMA'),lowerIndicator=ref('')
const chartType=ref(normalizePriceChartType(localStorage.getItem('quantdinger.mobile.chartType')||'candle_solid')),chartTypeSheetOpen=ref(false)
const chartCollapsed=ref(false)
const chartVisible=computed(()=>expanded.value||!chartCollapsed.value)
const chartTypeActions=computed(()=>PRICE_CHART_TYPES.map(value=>({name:t(`indicator_chart.chart_type_${value}`),value,color:value===chartType.value?'var(--v2-brand)':undefined})))
const selectedChartTypeLabel=computed(()=>t(`indicator_chart.chart_type_${chartType.value}`))
function selectChartType(item){chartTypeSheetOpen.value=false;chartType.value=normalizePriceChartType(item.value);localStorage.setItem('quantdinger.mobile.chartType',chartType.value)}
const sourceOpen=ref(false);const sourceActions=computed(()=>CHART_EXCHANGES.flatMap(id=>['spot','swap'].map(type=>({name:EXCHANGE_BRANDS[id]?.name+' · '+t(type==='swap'?'chart_trade.swap':'chart_trade.spot'),exchangeId:id,marketType:type}))))
async function selectSource(item) {
  sourceOpen.value = false
  if (form.exchangeId === item.exchangeId && form.marketType === item.marketType) return
  form.exchangeId = item.exchangeId
  form.marketType = item.marketType
  if (route.query.credential_id || route.query.exchange_id || route.query.market_type) {
    const query = { ...route.query, exchange_id: item.exchangeId, market_type: item.marketType }
    delete query.credential_id
    await Promise.all([router.replace({ query }), loadChart()])
  } else {
    await loadChart()
  }
}
const timeframes=['1m','3m','5m','15m','30m','1H','2H','4H','6H','8H','12H','1D','1W'];let request=0,paramsRequest=0,timer,layoutTimer,queuedChartLoad=false,queuedChartLoadSilent=true,activeChartRequestContext=''
const mainPeriods = ['5m', '15m', '1H', '4H', '1D', '1W']
const periodSheet = ref(false)
const otherPeriods = computed(() => timeframes.filter(time => !mainPeriods.includes(time))
  .map(name => ({ name, color: name === form.timeframe ? 'var(--v2-brand)' : undefined })))
function selectPeriod ({ name }) {
  periodSheet.value = false
  form.timeframe = name
  return loadChart()
}
const selectedIndicator=computed(()=>indicators.value.find(x=>Number(x.id)===form.indicatorId))
const filteredIndicators=computed(()=>{const keyword=indicatorQuery.value.trim().toLowerCase();if(!keyword)return indicators.value;return indicators.value.filter(item=>`${item.name||''} ${item.description||''}`.toLowerCase().includes(keyword))})
const latestPrice=computed(()=>{
 const candle=chartData.value?.candles?.at(-1)
 if(brokerLive.value&&Number.isFinite(candle?.display_price)&&candle.display_price>0)return candle.display_price
 return candle?.close==null?null:Number(candle.close)
})
const latestCandle=computed(()=>chartData.value?.candles?.at(-1)||null)
const brokerLive=ref(false)
let brokerCloseTimer=null
const change=computed(()=>{const open=Number(chartData.value?.candles?.at(-1)?.open);return open&&latestPrice.value!==null?(latestPrice.value-open)/open*100:null})
const price=value=>{
 if(value==null)return '—'
 if(chartData.value?.chart_stream&&chartData.value.pricePrecision!=null)return Number(value).toFixed(chartData.value.pricePrecision)
 return formatFuturesPrice(value,form.market,form.symbol,locale.value)??Number(value).toLocaleString(undefined,{maximumFractionDigits:Number(value)>=100?2:6})
}
const isNumeric=p=>['int','integer','float','number'].includes(p.type)
const parameterLabel=p=>p.label_key&&te(p.label_key)?t(p.label_key):p.label||p.name
const parameterOptions=p=>{
 const source=[p.options,p.values,p.choices,p.enum].find(Array.isArray)
 if(source)return source.map(item=>item&&typeof item==='object'?{value:item.value??item.key??item.name,label:String(item.label??item.name??item.value??item.key)}:{value:item,label:String(item)})
 const name=String(p.name||'').toLowerCase(),type=String(p.type||'').toLowerCase()
 return type==='timeframe'||/(^|_)(timeframe|frequency|interval)($|_)/.test(name)?timeframes.map(value=>({value,label:value})):[]
}
const chartContextSignature=()=>JSON.stringify([streamContext.value,form.indicatorId,form.params])
function applyChartData(data,context=snapshotContext()){
 if((data.server_feed||chartData.value?.chart_stream)&&!data.chart_stream)stopStream()
 if(data.chart_stream)data.pricePrecision=pendingBar?.precision??({USStock:4,HKStock:3,CNStock:2})[form.market]
 clearScheduledChartBar()
 chartData.value=data;displayedChartContext.value=context;updated.value=Date.now();writeChartSnapshot(context,data,updated.value)
 if(data.chart_stream&&!stream&&pageActive)startStream()
}
function restoreChartSnapshot(context=snapshotContext()){
 const cached=readChartSnapshot(context)
 if(!cached)return false
 chartData.value=cached.data;displayedChartContext.value=context;updated.value=Number(cached.updated||cached.savedAt||0);return Boolean(chartData.value?.candles?.length)
}
async function warmBaseChart(){
 const context=snapshotContext(),current=++warmRequest
 if(displayedChartContext.value===context&&chartData.value?.candles?.length)return
 if(restoreChartSnapshot(context))return
 try{
  const result=await klineApi.getKline({market:form.market,symbol:form.symbol,timeframe:form.timeframe,exchangeId:form.market.toLowerCase()==='crypto'?form.exchangeId:undefined,marketType:form.market.toLowerCase()==='crypto'?form.marketType:'spot',instrumentId:selectedInstrumentId.value||undefined,limit:360,suppressErrorToast:true})
  if(current!==warmRequest||context!==snapshotContext()||(displayedChartContext.value===context&&chartData.value?.candles?.length))return
  const candles=toCandles(result.data||[])
  if(candles.length)applyChartData({candles,server_feed:result.meta?.server_feed===true,chart_stream:result.meta?.chart_stream===true},context)
 }catch{}
}
async function loadChart(silent=false,queueIfBusy=false){
 const nextContext=chartContextSignature()
 if(displayedChartContext.value!==snapshotContext()){chartData.value=null;updated.value=0;void warmBaseChart()}
 if(chartRefreshing.value){
  if(silent&&!queueIfBusy&&nextContext===activeChartRequestContext)return
  queuedChartLoadSilent=queuedChartLoad?queuedChartLoadSilent&&silent:silent
  queuedChartLoad=true
  if(!silent||!chartData.value)loading.value=true
  return
 }
 chartRefreshing.value=true
 const current=++request
 const context=nextContext,started=Date.now();activeChartRequestContext=context
 if(!silent||!chartData.value)loading.value=true
 if(!silent)error.value=''
 try{
  let data
  if(form.indicatorId){const params=Object.fromEntries(parameters.value.map(p=>[p.name,p.type==='bool'?Boolean(form.params[p.name]):isNumeric(p)?Number(form.params[p.name]):form.params[p.name]]));data=(await indicatorApi.previewChart({indicator_id:form.indicatorId,market:form.market,symbol:form.symbol,timeframe:form.timeframe,exchange_id:form.market.toLowerCase()==='crypto'?form.exchangeId:undefined,market_type:form.market.toLowerCase()==='crypto'?form.marketType:'spot',instrument_id:selectedInstrumentId.value||undefined,params,limit:360},{suppressErrorToast:true})).data}
  else {
   const result=await klineApi.getKline({market:form.market,symbol:form.symbol,timeframe:form.timeframe,exchangeId:form.market.toLowerCase()==='crypto'?form.exchangeId:undefined,marketType:form.market.toLowerCase()==='crypto'?form.marketType:'spot',instrumentId:selectedInstrumentId.value||undefined,limit:360,suppressErrorToast:true})
   data={candles:result.data,server_feed:result.meta?.server_feed===true,chart_stream:result.meta?.chart_stream===true}
  }
  if(current!==request||context!==chartContextSignature())return
  data.candles=toCandles(data.candles||[])
  if(form.market==='Futures'&&!data.candles.length)throw new Error(t('brokerAccounts.forthright.feedUnavailable'))
  if(!data.server_feed&&!chartData.value?.chart_stream&&pendingBar&&lastTick>=started)data.candles=reconcileChartSnapshot(data.candles,chartData.value?.candles,pendingBar)
  if(data.chart_stream&&pendingBar&&streamIsFresh(lastTick))data.candles=reconcileChartSnapshot(data.candles,chartData.value?.candles,pendingBar)
  applyChartData(data)
 }catch(e){if(current===request&&context===chartContextSignature()&&!chartData.value?.candles?.length){error.value=e?.localizedMessage||t(e?.message||'audit.loadFailed');chartData.value=null}}
 finally{if(current===request){loading.value=false;chartRefreshing.value=false;activeChartRequestContext='';if(queuedChartLoad){const nextSilent=queuedChartLoadSilent;queuedChartLoad=false;queuedChartLoadSilent=true;queueMicrotask(()=>loadChart(nextSilent))}}}
}
async function selectIndicator(item){
 indicatorSheetOpen.value=false;form.indicatorId=item.indicatorId;parameters.value=[];form.params={};const current=++paramsRequest;loading.value=true
 try{const data=(await indicatorApi.getParams(form.indicatorId)).data||[];if(current!==paramsRequest)return;parameters.value=data;for(const p of data)form.params[p.name]=p.default??'';await loadChart()}catch(e){if(current===paramsRequest){error.value=e?.localizedMessage||e?.message||t('audit.loadFailed');loading.value=false}}
}
async function selectSymbol(item) {
  const market = item.market || 'Crypto'
  const query = { ...route.query, market, symbol: item.symbol, timeframe: form.timeframe }
  const changedMarket = market !== form.market
  if (changedMarket) {
    delete query.credential_id
    delete query.exchange_id
    delete query.market_type
  }
  pickedStock.value = item
  form.market = market
  form.symbol = item.symbol
  if (market.toLowerCase() === 'crypto') {
    const source = cryptoSource(item, form)
    if (source.exchangeId !== form.exchangeId || source.marketType !== form.marketType) delete query.credential_id
    Object.assign(form, source)
    query.exchange_id = source.exchangeId
    query.market_type = source.marketType
    selectedProduct.value = { ...item, exchange_id: source.exchangeId, market_type: source.marketType }
  } else selectedProduct.value = null
  await router.replace({ query })
  if (form.market === market && form.symbol === item.symbol) await loadChart()
}
async function onTradeContextChange(context) {
  if (!tradeSheet.value || !context.exchangeId || form.market.toLowerCase() !== 'crypto') return
  await selectSource(context)
}
function openAi(){router.push({path:'/ai',query:{symbol:form.symbol,market:form.market,timeframe:form.timeframe}})}
async function bootstrap(){void warmBaseChart();try{const loaded=await indicatorApi.getList();indicators.value=loaded.data||[];const id=Number(route.query.indicator_id||route.query.local_copy_id||0);const preferred=indicators.value.find(x=>Number(x.id)===id)||indicators.value[0];if(preferred)await selectIndicator({indicatorId:Number(preferred.id)});else await loadChart()}catch(e){if(!chartData.value?.candles?.length){error.value=e?.localizedMessage||e?.message||t('audit.loadFailed');await warmBaseChart()}}}
function clearStreamFallback(){clearTimeout(streamFallbackTimer);streamFallbackTimer=null}
let lastScheduledClosedBar=0
function clearScheduledChartBar(){if(chartFrame!==null)cancelAnimationFrame(chartFrame);chartFrame=null;pendingChartBar=null}
function flushChartBar(){chartFrame=null;const bar=pendingChartBar;pendingChartBar=null;if(bar)marketChart.value?.updateBar(bar)}
function scheduleChartBar(bar){
 if(pendingChartBar&&bar.timestamp>pendingChartBar.timestamp){cancelAnimationFrame(chartFrame);flushChartBar()}
 pendingChartBar=bar;if(chartFrame===null)chartFrame=requestAnimationFrame(flushChartBar)
}
function stopStream(){streamGeneration++;stream?.disconnect();stream=null;clearStreamFallback();clearScheduledChartBar();clearTimeout(brokerCloseTimer);brokerLive.value=false;lastTick=0;pendingBar=null;lastScheduledClosedBar=0}
function startBrokerChart(){
 const generation=streamGeneration
 const payload={market:form.market,symbol:form.symbol,timeframe:form.timeframe}
 stream=subscribeChart({
  base:getBaseUrl(),
  ticket:()=>indicatorApi.chartStreamTicket(payload),
  onQuiet(){if(generation===streamGeneration){brokerLive.value=false;lastTick=0}},
  onBar(bar){
   if(generation!==streamGeneration||!pageActive||document.hidden)return
   const data=chartData.value,rows=data?.candles,tail=rows?.at(-1)
   if(!data?.chart_stream||!tail||bar.timestamp<tail.timestamp)return
   const next=bar.timestamp>tail.timestamp
   if(next){
    rows.push(bar)
    if(rows.length>500)rows.shift()
    clearTimeout(brokerCloseTimer)
    brokerCloseTimer=setTimeout(()=>{if(pageActive&&!document.hidden)void loadChart(true,true)},3500)
   }else rows[rows.length-1]=bar
   data.pricePrecision=bar.precision
   lastTick=Date.now();pendingBar=bar;brokerLive.value=true
   scheduleChartBar(bar)
  }
 })
}
function startStream(){
 stopStream()
 if(chartData.value?.chart_stream&&displayedChartContext.value===snapshotContext()&&pageActive&&!document.hidden)return startBrokerChart()
 if(chartData.value?.server_feed&&displayedChartContext.value===snapshotContext())return
 if(!pageActive||document.hidden||form.market.toLowerCase()!=='crypto')return
 const generation=streamGeneration
 stream=new ExchangeKlineWs()
 const connecting=stream.connect(form.symbol,form.timeframe,{
  onTick(bar){
   if(generation!==streamGeneration||!pageActive||document.hidden)return
   const candles=chartData.value?.candles
   if(!candles?.length){pendingBar=bar;lastTick=Date.now();clearStreamFallback();return}
   const previousTail=candles.at(-1)?.timestamp||0
   const result=mergeStreamBar(candles,bar,form.timeframe)
   if(result==='gap'){pendingBar=bar;lastTick=0;void loadChart(true);return}
   if(result==='ignored')return
   pendingBar=bar
   lastTick=Date.now();updated.value=lastTick;clearStreamFallback()
   scheduleChartBar(bar)
   const closedTimestamp=bar.isClosed?bar.timestamp:result==='appended'?previousTail:0
   if(closedTimestamp>lastScheduledClosedBar){lastScheduledClosedBar=closedTimestamp;void loadChart(true,true)}
  },
   onError(){if(generation===streamGeneration){lastTick=0;requestRecovery()}},
   onReconnecting(){if(generation===streamGeneration)lastTick=0},
   onReconnected(){if(generation===streamGeneration)requestRecovery()}
  },form.exchangeId,{marketType:form.marketType,instrumentId:selectedInstrumentId.value})
 if(!connecting){stream=null;requestRecovery();return}
 streamFallbackTimer=setTimeout(()=>{if(generation===streamGeneration&&!streamIsFresh(lastTick))requestRecovery()},2500)
}
function requestRecovery(){const now=Date.now();if(now-lastRecovery<5000)return;lastRecovery=now;void loadChart(true)}
function resizeChartAfterActivation(){nextTick(()=>{marketChart.value?.resize();requestAnimationFrame(()=>marketChart.value?.resize());clearTimeout(layoutTimer);layoutTimer=setTimeout(()=>marketChart.value?.resize(),180)})}
function stop(){periodSheet.value=false;tradeSheet.value=false;expanded.value=false;pageActive=false;clearInterval(timer);timer=null;clearTimeout(layoutTimer);layoutTimer=null;stopStream();queuedChartLoad=false;queuedChartLoadSilent=true;request++;warmRequest++;loading.value=false;chartRefreshing.value=false}
function start(){
 pageActive=true;clearInterval(timer);startStream();resizeChartAfterActivation()
 timer=setInterval(()=>{
  if(loading.value||chartRefreshing.value||document.hidden)return
  const healthy=streamIsFresh(lastTick)
  if(!healthy)requestRecovery()
 },15000)
}
function visibilityChanged(){if(!pageActive)return;if(document.hidden)stopStream();else startStream()}
onMounted(()=>{void bootstrap();document.addEventListener('visibilitychange',visibilityChanged);document.addEventListener('keydown',handleChartKey)});onActivated(start);onDeactivated(stop);onBeforeUnmount(()=>{stop();paramsRequest++;document.removeEventListener('visibilitychange',visibilityChanged);document.removeEventListener('keydown',handleChartKey)})
watch([expanded,chartCollapsed],resizeChartAfterActivation)
watch(streamContext,startStream,{flush:'sync'})
watch(selectedInstrumentId,(value,previous)=>{if(pageActive&&value&&value!==previous)loadChart(true)})
watch(() => route.query, async (query, previous) => {
  if (route.path !== '/indicators/chart') return
  let changed = false
  const fields = { symbol: 'symbol', market: 'market', timeframe: 'timeframe' }
  if (String(query.market || form.market).toLowerCase() === 'crypto') {
    const source = cryptoSource(query, form)
    if (source.exchangeId !== form.exchangeId || source.marketType !== form.marketType) {
      Object.assign(form, source)
      changed = true
    }
  }
  for (const [param, key] of Object.entries(fields)) {
    if (!query[param] || query[param] === previous?.[param]) continue
    const value = key === 'timeframe' ? chartTimeframe(query[param]) : String(query[param])
    if (value === form[key]) continue
    form[key] = value
    changed = true
  }
  const id = Number(query.indicator_id || query.local_copy_id || 0)
  if (id && id !== form.indicatorId) await selectIndicator({ indicatorId: id })
  else if (changed) await loadChart()
})
watch(indicatorSheetOpen,value=>{if(!value)indicatorQuery.value=''})
</script>
<style scoped src="./chart-workspace.css"></style>
<style scoped>
.market-head .symbol strong { font-family: var(--font-display); }
.chart-source { display:inline-flex; align-items:center; gap:5px; font-size:11px; color:var(--v2-muted); }
.chart-source.is-streaming::before { content:''; width:6px; height:6px; border-radius:50%; background:var(--up); }
</style>
