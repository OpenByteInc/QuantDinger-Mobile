<template>
  <div class="account-page account-detail">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="t('profile_detail.details')" left-arrow @click-left="router.back()"><template #right><button class="text-button" :disabled="loading || busy" @click="refresh">{{ t('profile_detail.refresh') }}</button></template></van-nav-bar>
    <div class="detail-content">
      <header v-if="credential" class="account-heading"><ExchangeLogo :exchange="credential.exchange_id" :size="36"/><div><h1>{{ credential.name || brand }}</h1><p>{{ brand }} · {{ environment }}</p></div></header>
      <ForthrightUnlock v-if="credential?.exchange_id === 'forthright'" :credential-id="id" :refresh-version="authorizationRefresh" />
      <van-loading v-if="loading && !backgroundRefreshing" class="inline-loading"/>
      <div v-if="errors.length" class="account-errors" role="alert"><b>{{ t('profile_detail.partial') }}</b><p v-for="(error,index) in errors" :key="index">{{ error }}</p><button class="text-button" :disabled="loading" @click="refresh">{{ t('profile_detail.refresh') }}</button></div>
      <div class="plain-tabs account-tabs" role="tablist"><button v-for="tab in tabs" :key="tab" role="tab" :aria-selected="activeTab===tab" :class="{active:activeTab===tab}" @click="activeTab=tab">{{ t('profile_detail.'+tab) }}</button></div>
      <div class="account-meta">
        <button v-if="isStockBroker && activeTab === 'overview'" type="button" class="metric-help" @click="showAccountScope">
          {{ t('assetHome.currency') }} <b>{{ account?.currency || 'USD' }}</b><van-icon name="question-o" />
        </button>
        <span v-else-if="activeTab==='history' && history.length">{{ t(isDirectBroker ? 'profile_detail.recentExecutions' : 'profile_detail.recent',{count:history.length}) }}</span>
        <span v-else-if="isStockBroker && activeTab!=='overview'">
          {{ t('profile_detail.'+activeTab) }}<template v-if="!recordsFailed && (visibleRows.length || !loading)"> · {{ visibleRows.length }}</template>
        </span>
        <span v-else>{{ t('profile_detail.allAccounts') }}</span>
        <time v-if="updated" :datetime="new Date(updated).toISOString()">{{ t('profile_detail.updated',{time:date(updated)}) }}</time>
      </div>
      <template v-if="activeTab==='overview'">
        <section v-if="isStockBroker" class="metric-grid" :aria-label="account?.currency || 'USD'">
          <div v-for="metric in stockMetrics" :key="metric.key" :class="{'available-metric':isFutures && metric.key==='buyingPower'}">
            <button v-if="metric.help" class="metric-help" @click="showMetricHelp(metric)">{{ t(metric.label || 'profile_detail.'+metric.key) }} <van-icon name="question-o"/></button>
            <span v-else>{{ t(metric.label || 'profile_detail.'+metric.key) }}</span>
            <strong>{{ metric.value }}</strong>
          </div>
        </section>
        <section v-if="credential?.exchange_id === 'forthright' && nativeBalances.length" class="native-balances">
          <h2>
            <button type="button" class="metric-help" @click="showMetricHelp({label: nativeTitle, help: 'brokerAccounts.forthright.nativeCashHelp'})">
              {{ t(nativeTitle) }} <van-icon name="question-o" />
            </button>
          </h2>
          <div v-for="balance in nativeBalances" :key="balance.currency" class="native-row">
            <b>{{ balance.currency }}</b>
            <span v-if="nativeTitle !== balance.label">{{ t(balance.label) }}</span>
            <strong>{{ balance.amount }}</strong>
          </div>
        </section>
        <section v-for="market in markets" v-if="credential && !isStockBroker" :key="market" class="balance-section"><h2>{{ t('profile_detail.'+market) }} <small>{{ balances[market]?.currency || 'USDT' }}</small></h2><div class="metric-grid"><div><span>{{ t('profile_detail.total') }}</span><strong>{{ number(balances[market]?.total,2) }}</strong></div><div><span>{{ t('profile_detail.available') }}</span><strong>{{ number(balances[market]?.available,2) }}</strong></div></div></section>
      </template>
      <template v-else>
        <div v-if="credential && !isStockBroker" class="market-filter"><button v-for="market in ['all','spot','swap']" :key="market" :class="{active:marketFilter===market}" @click="marketFilter=market">{{ market==='all'?t('common.all'):t('profile_detail.'+market) }}</button></div>
        <AccountRecordPages :key="[id,activeTab,marketFilter].join(':')" :rows="visibleRows" :loading="loading" v-slot="{ items }">
          <article v-for="(row,index) in items" :key="[activeTab,row._market,row.inst_id || row.symbol,row.side,row.id || row.exchange_order_id || index].join(':')" class="account-record">
            <header><strong>{{ row.symbol || row.inst_id || '—' }}</strong><span :class="['side', /sell|short/i.test(row.side)?'negative':'positive']">{{ side(row.side) }}</span><small>{{ activeTab==='positions' ? (isStockBroker?t('brokerAccounts.market.'+(row.market||'USStock')):t('profile_detail.'+row._market)) : status(row.status)+(isStockBroker?'':' · '+t('profile_detail.'+row._market)) }}</small></header>
            <p v-if="activeTab==='positions' && row.symbol_name" class="section-note position-company">{{ row.symbol_name }}</p>
            <dl><div v-for="field in recordFields(row)" :key="field.key"><dt>{{ t(field.label || 'profile_detail.'+field.key) }}</dt><dd>{{ field.value }}</dd></div></dl>
            <footer><ForthrightAmend v-if="credential?.exchange_id==='forthright' && activeTab==='orders' && canCancelAccountOrder(row) && row.order_type==='limit'" :credential-id="id" :row="row" @changed="refresh" /><button v-if="credential?.exchange_id==='forthright' && activeTab==='positions' && row.market==='Futures' && row.quantity" class="text-button danger" :disabled="busy || loading" @click="closePosition(row)">{{ t('brokerAccounts.forthright.closePosition') }}</button><button v-if="isStockBroker && activeTab!=='positions' && canCancelAccountOrder(row)" class="text-button danger" :disabled="busy || loading" @click="cancel(row)">{{ t('audit.cancelOrder') }}</button><button v-if="isStockBroker || row.symbol?.includes('/')" class="text-button" @click="openChart(row.symbol,row.market_category||row.market||row.market_type||row._market)">{{ t('indicator_chart.view_chart') }} <van-icon name="arrow"/></button></footer>
          </article>
        </AccountRecordPages>
        <p v-if="!loading && !visibleRows.length" class="plain-empty">{{ recordsFailed?t('audit.loadFailed'):t('profile_detail.empty') }}</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import AccountRecordPages from '@/components/AccountRecordPages.vue'
import ForthrightAmend from '@/components/ForthrightAmend.vue'
import { exchangeEnvironmentKey } from '@/utils/accountEnvironment'
import {computed,onBeforeUnmount,ref,watch} from 'vue'
import {startVisiblePolling} from '@/utils/visiblePolling'
import {useRoute,useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'
import {showConfirmDialog,showDialog,showToast} from 'vant'
import {credentialsApi,alpacaApi,brokerApi,quickTradeApi} from '@/api'
import {brokerRowCurrency,forthrightErrorMessage} from '@/utils/forthright'
import ForthrightUnlock from '@/components/ForthrightUnlock.vue'
import ExchangeLogo from '@/components/ExchangeLogo.vue'
import {EXCHANGE_BRANDS,isDirectOpenApiBroker,isStockBroker as stockBroker} from '@/constants/exchanges'
import {accountMoney,accountNumber,accountPrice,canCancelAccountOrder,snapshotIssue} from '@/utils/accountDetail'
import {balanceIssue,localizedBalanceIssue} from '@/utils/balanceIssue'
import {notificationTime} from '@/utils/notificationDetail'
const {t,te,locale}=useI18n(),route=useRoute(),router=useRouter()
const credential=ref(null),account=ref(null),balances=ref({}),positions=ref([]),orders=ref([]),history=ref([]),errors=ref([]),updated=ref(null)
const positionCount=ref(null),recentFills=ref(null)
const loading=ref(false),backgroundRefreshing=ref(false),busy=ref(false),activeTab=ref('overview'),marketFilter=ref('all')
const failedSections=ref([]),snapshotWarnings=ref([])
const authorizationRefresh=ref(0)
let sequence=0,alive=true
const id=computed(()=>Number(route.params.id)),isAlpaca=computed(()=>credential.value?.exchange_id==='alpaca')
const isDirectBroker=computed(()=>isDirectOpenApiBroker(credential.value?.exchange_id)),isStockBroker=computed(()=>stockBroker(credential.value?.exchange_id))
const brand=computed(()=>EXCHANGE_BRANDS[credential.value?.exchange_id]?.name||credential.value?.exchange_id||'')
const environment = computed(() => {
  const account = credential.value
  if (account?.exchange_id === 'forthright') {
    return t('brokerAccounts.forthright.' + (account.account_type || 'securities')) + ' · ' +
      t('brokerAccounts.forthright.' + (account.environment || 'sandbox'))
  }
  if (isAlpaca.value) return t(/paper/i.test(account?.api_key_hint || '') ? 'audit.paperMode' : 'credentials.environment_live')
  if (isDirectBroker.value) {
    const value = String(account?.environment || 'live').toLowerCase()
    return t(value === 'paper' ? 'broker_mobile.paper' : ['sandbox', 'testnet'].includes(value) ? 'broker_mobile.sandbox' : 'broker_mobile.live')
  }
  return t(exchangeEnvironmentKey(account))
})
const markets=computed(()=>isStockBroker.value?[]:credential.value?.market_scope==='spot'?['spot']:credential.value?.market_scope==='swap'?['swap']:['spot','swap'])
const tabs=computed(()=>['overview','positions','orders',...(isStockBroker.value?['history']:[])])
const number=(v,digits=6)=>accountNumber(v,digits,locale.value)
const price=v=>accountPrice(v,locale.value)
const date=v=>notificationTime(v)?.toLocaleString(locale.value)||'—'
const isFutures=computed(()=>credential.value?.exchange_id==='forthright' && account.value?.account_type==='futures')
function showMetricHelp(metric){showDialog({title:t(metric.label || 'profile_detail.'+metric.key),message:t(metric.help),confirmButtonText:t('common.confirm')})}
function showAccountScope() {
  const notes = [t('profile_detail.allAccounts')]
  if (credential.value?.exchange_id === 'forthright') {
    notes.push(t('brokerAccounts.forthright.convertedCash'), t('brokerAccounts.forthright.currencyHint'))
  }
  showDialog({ title: t('profile_detail.overview'), message: notes.join('\n\n'), confirmButtonText: t('common.confirm') })
}
const nativeBalances = computed(() => (account.value?.balances || []).map(balance => ({
  currency: balance.currency || String(balance.ccy || '').replace(/^HK-/, '') || '—',
  amount: number(balance.available_cash ?? balance.cash, 2),
  label: balance.available_cash != null ? 'brokerAccounts.forthright.nativeCash' : 'brokerAccounts.forthright.originalCash'
})))
const nativeTitle = computed(() => {
  const rows = nativeBalances.value
  return rows.length && rows.every(row => row.label === rows[0].label)
    ? rows[0].label : 'brokerAccounts.forthright.nativeBalances'
})
const stockMetrics=computed(()=>[
  ...['equity','cash','buyingPower'].map(key=>({
    key,
    label: isFutures.value && key !== 'equity' ? 'brokerAccounts.forthright.' + ({cash:'convertedCashLabel',buyingPower:'available_funds'}[key]) : null,
    help: isFutures.value ? 'brokerAccounts.forthright.' + ({equity:'equityHelp',cash:'cashHelp',buyingPower:'availableFundsHelp'}[key]) : null,
    value: number(account.value?.[key === 'buyingPower' ? 'buying_power' : key], 2)
  })),
  ...(isFutures.value?['initial_margin','maintenance_margin'].map(key=>({key,label:'brokerAccounts.forthright.'+key,help:'brokerAccounts.forthright.'+key+'Help',value:number(account.value?.[key],2)})):[]),
  {key:'status',value:account.value?.account_blocked||account.value?.trading_blocked?t('account_ui.blocked'):account.value?.status==='ACTIVE'?t('profile_detail.active'):account.value?.status||'—'},
  {key:'positionCount',value:number(positionCount.value,0)}, {key:'recentFills',label:isDirectBroker.value?'profile_detail.executionCount':undefined,value:number(recentFills.value,0)}
])
const visibleRows=computed(()=>{const rows=activeTab.value==='positions'?positions.value:activeTab.value==='history'?history.value:orders.value;return isStockBroker.value||marketFilter.value==='all'?rows:rows.filter(r=>r._market===marketFilter.value)})
const recordsFailed=computed(()=>{
  if(failedSections.value.includes(activeTab.value) || failedSections.value.includes('snapshot'))return true
  return snapshotWarnings.value.some(code=>{
    if(code==='brokerAccounts.snapshotSpotOrdersFailed')return activeTab.value==='orders' && marketFilter.value!=='swap'
    if(code==='brokerAccounts.snapshotSwapOrdersFailed')return activeTab.value==='orders' && marketFilter.value!=='spot'
    return true
  })
})
function side(value){const key=String(value||'').toLowerCase();return key==='buy'?t('audit.buySpot'):key==='sell'?t('audit.sellSpot'):['long','short'].includes(key)?t('profile_detail.'+key):value||'—'}
function status(value){if(value==='open')return t('profile_detail.open');const key='account_ui.status.'+String(value||'').toLowerCase();return te(key)?t(key):value||'—'}
function orderType(value){return ['market','limit'].includes(value)?t('chart_trade.order_'+value):value||'—'}
function recordFields(row){
  const currency=brokerRowCurrency(row,credential.value?.exchange_id)
  const money=value=>accountMoney(value,currency,locale.value)
  const quote=value=>{
    if(row.market==='Futures')return accountPrice(value,locale.value,row.market,row.symbol)
    if(!isStockBroker.value)return price(value)
    return Number(value)>0?money(value):'—'
  }
  if(activeTab.value==='positions')return [
    {key:'quantity',value:number(row.quantity??row.size,8)}, {key:'entry',value:quote(row.avg_entry_price??row.entry_price)},
    ...(isStockBroker.value?[{key:'current',value:quote(row.current_price)},{key:'value',value:money(row.market_value)},{key:'pnl',value:money(row.unrealized_pnl)}]:[])
  ]
  const fee=credential.value?.exchange_id==='forthright'?[{key:'fee',label:'chart_trade.fee',value:accountMoney(row.fee_amount,row.fee_currency||currency,locale.value)}]:[]
  if(activeTab.value==='history' && isDirectBroker.value)return [
    {key:'filled',value:number(row.filled_qty??row.filled)}, {key:'fillPrice',value:quote(row.filled_avg_price)},
    {key:'filledAt',value:date(row.filled_at)}, ...fee, {key:'orderId',value:row.order_id||row.id||'—'}
  ]
  return [{key:'orderType',value:orderType(row.order_type||row.orderType)},{key:'quantity',value:number(row.quantity??row.amount)},{key:'price',value:quote(row.limit_price??row.price)},{key:'filled',value:number(row.filled_qty??row.filled)},
    ...(isStockBroker.value?[{key:'fillPrice',value:quote(Number(row.filled_qty??row.filled)>0?row.filled_avg_price:null)},{key:'submitted',value:date(row.submitted_at)},{key:'filledAt',value:date(row.filled_at)}]:[]),
    ...fee,
    {key:'orderId',value:row.id||row.exchange_order_id||'—'}]
}
function applySection(key,data){
  if(['positions','orders','history'].includes(key) && !Array.isArray(data))throw new Error(t('audit.loadFailed'))
  if(key==='status')credential.value={...credential.value,environment:data?.environment||(data?.paper?'paper':'live'),connection_status:data?.connected?'connected':'error'}
  else if(key==='account')account.value=data
  else if(key==='positions'){positions.value=data;positionCount.value=data.length}
  else if(key==='orders')orders.value=data
  else if(key==='history'){
    history.value=data
    recentFills.value=isDirectBroker.value?data.length:data.filter(r=>r.status==='filled').length
  }else if(key==='snapshot'){
    snapshotWarnings.value=snapshotIssue(data)
    if(![data?.spot_positions,data?.swap_positions,data?.open_orders].every(Array.isArray))throw new Error(t('audit.loadFailed'))
    positions.value=[...data.spot_positions.map(r=>({...r,_market:'spot'})),...data.swap_positions.map(r=>({...r,_market:'swap'}))]
    orders.value=data.open_orders.map(r=>({...r,_market:['spot','cash'].includes(r.market_type||r.marketType)?'spot':'swap'}))
    errors.value.push(...snapshotWarnings.value.map(message=>te(message)?t(message):message))
  }else{
    const issue=balanceIssue(data,key)
    if(issue)errors.value.push(`${t('profile_detail.'+key)}: ${localizedBalanceIssue(issue,t,te)}`)
    else balances.value[key]=data
  }
}
async function refresh(background=false){
  if(loading.value||!id.value)return
  const token=++sequence,credentialId=id.value;loading.value=true;backgroundRefreshing.value=background===true;errors.value=[]
  failedSections.value=[];snapshotWarnings.value=[]
  if(background!==true){positionCount.value=null;recentFills.value=null;account.value=null;balances.value={};positions.value=[];orders.value=[];history.value=[];updated.value=null}
  try{
    if(!credential.value||Number(credential.value.id)!==credentialId){const list=await credentialsApi.list();if(token!==sequence)return;credential.value=list.data.find(x=>Number(x.id)===credentialId);if(!credential.value)throw new Error(t('audit.noAccount'))}
    const params={credential_id:credentialId}
    const requests=isAlpaca.value?[
      ['account',()=>alpacaApi.account(params)],['positions',()=>alpacaApi.positions(params)],['orders',()=>alpacaApi.orders({...params,status:'open',limit:500})],['history',()=>alpacaApi.orders({...params,status:'all',limit:100})]
    ]:isDirectBroker.value?[
      ['status',()=>brokerApi.status(credential.value.exchange_id,credentialId)],
      ['account',()=>brokerApi.account(credential.value.exchange_id,credentialId)],
      ['positions',()=>brokerApi.positions(credential.value.exchange_id,credentialId)],
      ['orders',()=>brokerApi.orders(credential.value.exchange_id,credentialId,{status:'open',limit:100})],
      ['history',()=>brokerApi.fills(credential.value.exchange_id,credentialId,{limit:100})]
    ]:[['snapshot',()=>credentialsApi.snapshot(credentialId)],...markets.value.map(m=>[m,()=>quickTradeApi.getBalance(credentialId,m)])]
    const loadSection=async ([key,fetch])=>{
      try{
        const response=await fetch()
        if(token!==sequence || !alive)return
        if(response?.success===false || response?.code===0)throw new Error(t('audit.loadFailed'))
        applySection(key,response.data)
        updated.value=Date.now()
      }catch(error){
        if(token!==sequence || !alive)return
        failedSections.value.push(key)
        if(key==='positions'){positions.value=[];positionCount.value=null}
        if(key==='orders')orders.value=[]
        if(key==='history'){history.value=[];recentFills.value=null}
        const label={snapshot:'positions',account:'overview'}[key]||key
        errors.value.push(`${t('profile_detail.'+label)}: ${error?.localizedMessage||error?.message||t('audit.loadFailed')}`)
      }
    }
    if(credential.value.exchange_id==='forthright'){
      for(const request of requests){
        if(token!==sequence||!alive)return
        await loadSection(request)
      }
    }else await Promise.all(requests.map(loadSection))
  }catch(e){
    if(token===sequence){failedSections.value=['snapshot'];errors.value=[e.localizedMessage||e.message||t('audit.loadFailed')]}
  }finally{
    if(token===sequence){loading.value=false;authorizationRefresh.value++}
  }
}
async function cancel(row){if(busy.value||!canCancelAccountOrder(row))return;const credentialId=id.value;busy.value=true;try{await showConfirmDialog({title:t('audit.cancelOrder'),message:`${t('audit.confirmCancel')}\n${credential.value.name||brand.value} · ${row.symbol}\n${row.id}`});if(!alive||id.value!==credentialId)return;if(isDirectBroker.value)await brokerApi.cancelOrder(credential.value.exchange_id,credentialId,row.id);else await alpacaApi.cancelOrder(row.id,{credential_id:credentialId});showToast(t('account_ui.submitted'));await refresh()}catch(e){if(e?.message)showToast(e.localizedMessage||e.message)}finally{busy.value=false}}
async function closePosition(row){
  if(busy.value||loading.value)return
  const credentialId=id.value,payload={symbol:row.symbol,expected_quantity:row.quantity};busy.value=true
  try{
    await showConfirmDialog({title:t('brokerAccounts.forthright.closePosition'),message:`${credential.value.name} · ${environment.value}\n${t('brokerAccounts.forthright.closeConfirm',{symbol:row.symbol,quantity:Math.abs(row.quantity)})}`})
    if(!alive||id.value!==credentialId)return
    await brokerApi.closePosition(credentialId,payload);showToast(t('account_ui.submitted'))
  }catch(e){if(e?.message)showToast(forthrightErrorMessage(e,t))}finally{busy.value=false;await refresh()}
}
function openChart(symbol,market){if(!symbol)return;const isHongKong=['tiger','forthright'].includes(credential.value?.exchange_id)&&(/hkstock|hong.?kong|^hk$/i.test(String(market||''))||/\.HK$|^HK[:.]/i.test(symbol));const stockMarket=credential.value?.account_type==='futures'?'Futures':isHongKong?'HKStock':'USStock';router.push({path:'/indicators/chart',query:{market:isStockBroker.value?stockMarket:'Crypto',symbol,credential_id:id.value,exchange_id:credential.value.exchange_id,market_type:market||'spot',timeframe:'1D'}})}
watch(id,()=>{++sequence;loading.value=false;credential.value=null;activeTab.value='overview';marketFilter.value='all';refresh()},{immediate:true})
const stopPolling=startVisiblePolling(()=>refresh(true),{enabled:()=>credential.value?.exchange_id==='forthright'&&credential.value?.account_type==='futures'&&!loading.value&&!busy.value})
onBeforeUnmount(()=>{alive=false;++sequence;stopPolling()})
</script>

<style scoped>
.account-detail :deep(.van-nav-bar) { background: var(--v2-surface) !important; }
.position-company{overflow-wrap:anywhere}
.account-page.account-detail .account-tabs{display:flex;gap:4px;padding:3px;border:0;border-radius:12px;background:var(--v2-surface-2);margin:0;overflow:visible}
.account-page.account-detail .account-tabs button{flex:1;min-width:0;min-height:40px;padding:5px 2px;border:0;border-radius:8px;background:transparent;color:var(--v2-muted);font:inherit;font-size:12px;line-height:1.4;overflow-wrap:anywhere}
.account-page.account-detail .account-tabs button.active{background:var(--v2-brand);color:var(--v2-on-brand);font-weight:600}
.account-tabs button:focus-visible,.metric-help:focus-visible{outline:2px solid var(--v2-brand) !important;outline-offset:2px}
.metric-help{display:flex;align-items:center;gap:6px;min-height:28px;margin:-6px 0;padding:6px 0;border:0;background:transparent;color:var(--v2-muted);font:inherit;font-size:12px;text-align:start;line-height:1.5}
.metric-help .van-icon{flex-shrink:0;font-size:14px}
.metric-grid .available-metric{background:var(--v2-surface-2)}
.account-meta { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 2px 8px; padding: 10px 0; color: var(--text-2); font-size: 12px; line-height: 20px; }
.account-meta b { color: var(--text); font-weight: 600; }
.account-meta time { font-variant-numeric: tabular-nums; }
.account-meta .metric-help { min-height: 40px; margin: -10px 0; }
.detail-content { padding: 0 16px calc(24px + var(--safe-area-bottom, 0px)); }
.account-heading { display: flex; align-items: center; gap: 10px; padding: 12px 0; margin-bottom: 12px; }
.account-heading:has(+ .forthright-unlock) { margin-bottom: 0; }
.account-heading > div { min-width: 0; }
.account-heading h1 { font-size: 17px; line-height: 1.35; margin: 0; overflow-wrap: anywhere; }
.account-heading p { font-size: 12px; margin: 3px 0 0; color: var(--text-2); }
.metric-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
.metric-grid > div { display: flex; flex-direction: column; justify-content: space-between; min-width: 0; gap: 3px; padding: 10px 12px; }
.metric-grid > div:nth-child(n+3) { border-top: 1px solid var(--border); }
.metric-grid span { color: var(--text-2); font-size: 12px; line-height: 18px; }
.metric-grid strong { font-size: clamp(15px, 4.3vw, 18px); font-weight: 600; line-height: 22px; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.native-balances { margin-top: 12px; }
.native-balances h2 { margin: 0; }
.native-balances .metric-help { margin: 0; min-height: 40px; font-size: 14px; font-weight: 600; color: var(--text); }
.native-balances .van-icon { color: var(--text-2); }
.native-row { display: flex; gap: 10px; align-items: center; min-height: 42px; border-top: 1px solid var(--border); font-size: 14px; }
.native-row span { color: var(--text-2); font-size: 12px; }
.native-row strong { margin-left: auto; text-align: right; font-size: 15px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
@media (max-width: 360px) {
  .detail-content { padding-inline: 12px; }
  .metric-grid > div { padding: 9px 10px; }
  .account-meta { font-size: 11px; }
}
.section-note{font-size:12px;color:var(--text-2);line-height:1.6;margin:8px 0 14px}.inline-loading{padding:20px;text-align:center}.account-errors{padding:12px;border:1px solid var(--border);border-left:3px solid var(--v2-orange);font-size:12px;line-height:1.6;overflow-wrap:anywhere}.account-errors p{margin:5px 0}.balance-section h2{font-size:15px;margin:14px 0 8px}.balance-section h2 small{font-size:11px;color:var(--text-2);margin-left:6px}.market-filter{display:flex;gap:8px;margin:14px 0}.market-filter button{padding:6px 14px;border:0;background:transparent;color:var(--text-2);border-radius:6px}.market-filter button.active{background:var(--surface-raised);color:var(--text)}.account-record{padding:16px 0;border-bottom:1px solid var(--border)}.account-record header{display:flex;align-items:center;gap:8px}.account-record header strong{font-size:15px;font-weight:600;overflow-wrap:anywhere}.account-record header small{margin-left:auto;color:var(--text-2);font-size:11px}.side{font-size:12px}.positive{color:var(--v2-green)}.negative{color:var(--v2-red)}.account-record dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0}.account-record dt{font-size:11px;color:var(--text-2);margin-bottom:4px}.account-record dd{margin:0;font-size:13px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.account-record dl>div:last-child:nth-child(odd){grid-column:1/-1}.account-record footer{display:flex;justify-content:flex-end;gap:20px}.danger{color:var(--v2-red)}
</style>
