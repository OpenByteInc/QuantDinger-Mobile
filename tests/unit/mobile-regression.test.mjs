import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildOrder,validateOrder,tradeProductFields,isCryptoProduct,OPEN_ORDER_STATUSES} from '../../src/utils/tradeOrder.js'
import {toCandles,signalPoints,toTimestamp} from '../../src/utils/chartData.js'
import {createPlotRenderer} from '../../src/utils/pcPlotRenderer.js'
import audit from '../../src/locales/audit.js'
import {buildOAuthStartUrl} from '../../src/utils/oauthUrl.js'
import {balanceIssue,localizedBalanceIssue} from '../../src/utils/balanceIssue.js'
import exchangeAccountErrors from '../../src/locales/exchange-account-errors.js'
import { progressiveRefresh } from '../../src/utils/progressiveRefresh.js'
import { quickOrderMessage } from '../../src/utils/quickOrderMessage.js'

const form={amount:'100',sell_quantity:'',price:'65000',leverage:'5',order_type:'market',margin_mode:'cross',tp_price:'70000',sl_price:'60000'}
const order=overrides=>buildOrder({credentialId:7,symbol:'BTC/USDT',marketType:'swap',form,side:'buy',...overrides})
const context={available:482.71,price:65000,balanceReady:true}
test('native OAuth always opens an absolute URL after the fixed API host was removed',()=>{
 assert.equal(buildOAuthStartUrl({baseUrl:'',webOrigin:'https://m.quantdinger.com',provider:'google',redirectUri:'com.quantdinger.mobile://login'}),'https://m.quantdinger.com/api/auth/oauth/google?redirect=com.quantdinger.mobile%3A%2F%2Flogin&client_type=mobile')
 assert.equal(buildOAuthStartUrl({baseUrl:'https://api.example.com/',webOrigin:'https://m.example.com',provider:'google',redirectUri:'com.quantdinger.mobile://login'}),'https://api.example.com/api/auth/oauth/google?redirect=com.quantdinger.mobile%3A%2F%2Flogin&client_type=mobile')
 assert.throws(()=>buildOAuthStartUrl({provider:'google',redirectUri:'x'}),/absolute HTTP\(S\) origin/)
})
test('quick trade payload matches the PC contract including margin',()=>{
 assert.deepEqual(order(),{credential_id:7,symbol:'BTC/USDT',market_type:'swap',side:'buy',order_type:'market',amount:100,price:0,leverage:5,margin_mode:'cross',tp_price:70000,sl_price:60000,source:'indicator'})
 assert.equal(validateOrder(order(),context),'')
})
test('spot orders cannot inherit derivative leverage or margin mode',()=>{
 const result=order({marketType:'spot'});assert.equal(result.leverage,1);assert.equal(result.margin_mode,undefined)
})
test('exchange equity orders cannot be submitted as crypto',()=>{
 assert.throws(()=>order({marketType:'spot',product:{instrument_id:'rAAPLUSDT',product_type:'tokenized_equity',api_family:'reality'}}),/account_ui.unsupported/)
})
test('Alpaca accounts load on first mount and remember the selected credential',()=>{
 const source=readFileSync(new URL('../../src/components/AlpacaTradePanel.vue',import.meta.url),'utf8')
 assert.match(source,/onMounted\(start\)/);assert.match(source,/onActivated\(start\)/);assert.match(source,/localStorage\.setItem\(ACCOUNT_STORAGE_KEY,id\)/)
})
test('spot sell sends an exact base quantity and validates against base holdings',()=>{
 const result=order({marketType:'spot',side:'sell',form:{...form,amount:'',sell_quantity:'0.001',tp_price:'',sl_price:''}})
 assert.equal(result.quantity,0.001);assert.equal(result.amount,0)
 assert.equal(validateOrder(result,{available:0.002,price:65000,balanceReady:true}),'')
 assert.equal(validateOrder(result,{available:0.0005,price:65000,balanceReady:true}),'audit.insufficientBalance')
})
test('spot buy can send an exact base quantity',()=>{
 const result=order({marketType:'spot',side:'buy',form:{...form,amount:'',buy_input_mode:'quantity',buy_quantity:'0.001',tp_price:'',sl_price:''}})
 assert.equal(result.quantity,0.001);assert.equal(result.amount,0)
 assert.equal(validateOrder(result,{available:0.002,price:65000,balanceReady:true}),'')
})
test('spot sell can send a quote amount',()=>{
 const result=order({marketType:'spot',side:'sell',form:{...form,sell_input_mode:'amount',sell_amount:'50',tp_price:'',sl_price:''}})
 assert.equal(result.quantity,undefined);assert.equal(result.amount,50)
 assert.equal(validateOrder(result,{available:100,price:65000,balanceReady:true}),'')
})
test('invalid amount, price, leverage and disconnected balances prevent order submission',()=>{
 for(const amount of ['','0','-1','Infinity','NaN'])assert.ok(validateOrder(order({form:{...form,amount}}),context))
 for(const leverage of ['0','126','1.5','Infinity'])assert.ok(validateOrder(order({form:{...form,leverage}}),context))
 assert.equal(validateOrder(order(),{...context,balanceReady:false}),'audit.stale')
 assert.equal(validateOrder(order({form:{...form,amount:483}}),context),'audit.insufficientBalance')
 assert.ok(validateOrder(order({form:{...form,order_type:'limit',price:0}}),context))
})
test('TP and SL validation distinguishes long and short against execution price',()=>{
 assert.equal(validateOrder(order({side:'sell'}),context),'audit.invalidRisk')
 assert.equal(validateOrder(order({side:'sell',form:{...form,tp_price:'60000',sl_price:'70000'}}),context),'')
 assert.equal(validateOrder(order({form:{...form,order_type:'limit',price:72000}}),context),'audit.invalidRisk')
 assert.equal(validateOrder(order({form:{...form,tp_price:'NaN'}}),context),'audit.invalidRisk')
})
test('PC pending status set excludes filled, cancelled and AI rejected trades',()=>{
 for(const status of ['new','open','pending','submitted','partially_filled','accepted','cancel_pending'])assert.ok(OPEN_ORDER_STATUSES.has(status))
 for(const status of ['filled','canceled','failed','ai_rejected'])assert.equal(OPEN_ORDER_STATUSES.has(status),false)
})
test('candles preserve missing values and normalize seconds, milliseconds and ISO dates',()=>{
 assert.equal(toTimestamp(1790000000),1790000000000)
 assert.equal(toTimestamp(1790000000000),1790000000000)
 assert.equal(toTimestamp('2026-09-21T00:00:00Z'),Date.parse('2026-09-21T00:00:00Z'))
 assert.equal(toTimestamp(null),null)
 assert.equal(toCandles([{time:'invalid',open:1,high:2,low:1,close:2}]).length,0)
})
test('signal flags anchor to candle prices and numeric prices remain actual prices',()=>{
 const candles=toCandles([{time:1790000000,open:100,high:105,low:95,close:101},{time:1790003600,open:102,high:110,low:100,close:107}])
 const points=signalPoints([{name:'buy',type:'buy',data:[true,null]},{name:'sell',type:'sell',data:[false,109]}],candles)
 assert.equal(points.length,2);assert.equal(points[0].value,95);assert.equal(points[1].value,109)
})
test('custom plot values align by candle time after history window changes',()=>{
 const renderer=createPlotRenderer({value:'light'})
 const result=renderer.buildAlignedPlotRows([{timestamp:1000},{timestamp:2000},{timestamp:3000}],{ema:[null,10,20]},[{timestamp:2000},{timestamp:3000}])
 assert.deepEqual(result,[{ema:10},{ema:20}])
 const derived=renderer.buildAlignedPlotRows([{timestamp:1000},{timestamp:2000},{timestamp:3000}],{ema:[null,10,20]},[{timestamp:2001,sourceTimestamp:2000},{timestamp:3001,sourceTimestamp:3000}])
 assert.deepEqual(derived,[{ema:10},{ema:20}])
})
test('six factor lamps have six independent labeled lanes and retain runtime colors',()=>{
 const renderer=createPlotRenderer({value:'dark'})
 const plots=['MACD','KDJ','RSI','LWR','BBI','MTM'].flatMap(name=>['red','green'].map(color=>({name:name+' '+color,type:'lamp',overlay:false,color,data:[{value:1,color},null]})))
 const bundle=renderer.build(2,plots,'Six Factor')
 assert.equal(bundle.lampBeltMeta.laneCount,6);assert.deepEqual(bundle.lampBeltMeta.laneKeys,['MACD','KDJ','RSI','LWR','BBI','MTM'])
 assert.equal(bundle.plotDataMap.macd_red__color[0],'red');assert.equal(bundle.plotDataMap.macd_red[1],null)
 assert.equal(typeof bundle.extra.draw,'function')
})
test('trend clouds preserve both bounds and limit mobile fill opacity',()=>{
 const renderer=createPlotRenderer({value:'dark'})
 const bundle=renderer.build(3,[{name:'Trend cloud',type:'cloud',overlay:true,color:'#22c55e',opacity:.5,data:[null,{upper:110,lower:100,color:'#ef4444'},{upper:90,lower:95}]}])
 assert.deepEqual(bundle.plotDataMap.trend_cloud,[null,110,90])
 assert.deepEqual(bundle.plotDataMap.trend_cloud__lower,[null,100,95])
 const figure=bundle.figures.find(item=>item.key==='trend_cloud')
 assert.equal(figure.type,'bar')
 assert.equal(figure.styles({current:{indicatorData:{trend_cloud__color:'#ef4444'}}}).color,'rgba(239, 68, 68, 0.24)')
 const attrs=figure.attrs({coordinate:{current:{x:20,trend_cloud:10,trend_cloud__lower:30}},data:{current:{}},barSpace:{bar:7}})
 assert.equal(attrs.height,20.8)
})
test('all mobile audit copy is translated in all five languages',()=>{
 const leaves=value=>Object.values(value).flatMap(x=>typeof x==='object'?leaves(x):[x])
 const english=Object.keys(audit['en-US'])
 for(const lang of ['zh-CN','zh-TW','en-US','ja-JP','ko-KR']){assert.deepEqual(Object.keys(audit[lang]),english);assert.ok(leaves(audit[lang]).every(value=>typeof value==='string'&&value.length>0))}
})

function loadPanel(api,dialog=async()=>{}){
 api={getPositionHistory:async()=>({data:{supported:true,positions:[]}}),getPositionProtection:async()=>({data:{supported:true,orders:[]}}),updatePositionProtection:async()=>({data:{}}),...api}
 const source=readFileSync(new URL('../../src/components/ChartTradePanel.vue',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0].replace(/^import .*$/gm,'').replace('export default','return')
 const components={AccountSyncStatus:{},AppPagination:{},TradeOptionPicker:{},progressiveRefresh,quickOrderMessage}
 const script='const {AccountSyncStatus,AppPagination,TradeOptionPicker,progressiveRefresh,quickOrderMessage}=components;'+source
 const store={selectedCredentialId:7,marketType:'swap',balance:null,history:[],positions:[],setBalance(value){this.balance=value},setHistory(value){this.history=value},setPositions(value){this.positions=value}}
 const options=new Function('quickTradeApi','showConfirmDialog','showToast','ExchangeLogo','StockTradePanel','ForthrightFuturesPanel','buildOrder','validateOrder','tradeProductFields','OPEN_ORDER_STATUSES','balanceIssue','localizedBalanceIssue','components',script)(api,dialog,()=>{},null,null,null,buildOrder,validateOrder,tradeProductFields,OPEN_ORDER_STATUSES,balanceIssue,localizedBalanceIssue,components)
 const vm={...options.data(),quickTradeStore:store,selectedCredentialId:7,selectedCredential:{id:7,name:'Gate'},selectedCredentialLabel:'Gate',isCrypto:true,normalizedSymbol:'BTC/USDT',marketType:'swap',livePrice:65000,$t:key=>key,$te:()=>true,form:{...form},$emit:()=>{}}
 vm.$refs={}
 vm.$nextTick=callback=>callback()
 for(const [name,method] of Object.entries(options.methods))vm[name]=method.bind(vm)
 vm.schedulePostTradeRefresh=()=>{}
 Object.defineProperty(vm,'activeBalanceAvailable',{get:()=>Number(store.balance?.available||0)})
 Object.defineProperty(vm,'sellQuantity',{get:()=>options.computed.sellQuantity.call(vm)})
 Object.defineProperty(vm,'positions',{get:()=>store.positions})
 Object.defineProperty(vm,'history',{get:()=>store.history})
 Object.defineProperty(vm,'openOrders',{get:()=>options.computed.openOrders.call(vm)})
  return vm
}

test('account sync is minute-based, resets after an action and pauses while hidden',async t=>{
 t.mock.timers.enable({apis:['setInterval','setTimeout','Date'],now:20000})
 const originalWindow=globalThis.window,originalDocument=globalThis.document
 globalThis.window={setInterval,clearInterval}
 globalThis.document={hidden:false}
 const counts={balance:0,positions:0,history:0}
 const panel=loadPanel({
  getBalance:async()=>{counts.balance++;return {data:{available:100}}},
  getPosition:async()=>{counts.positions++;return {data:[]}},
  getHistory:async()=>{counts.history++;return {data:[]}}
 })
 const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()}
 t.after(()=>{panel.stopPolling();globalThis.window=originalWindow;globalThis.document=originalDocument})
 await panel.refreshTradeData()
 panel.startAccountPolling()
 t.mock.timers.tick(59000);await flush()
 assert.deepEqual(counts,{balance:1,positions:1,history:1})
 t.mock.timers.tick(1000);await flush()
 assert.deepEqual(counts,{balance:2,positions:2,history:2})
 t.mock.timers.tick(50000);await panel.refreshTradeData({freshPositions:true})
 assert.deepEqual(counts,{balance:3,positions:3,history:3})
 t.mock.timers.tick(10000);await flush()
 assert.equal(counts.positions,3)
 t.mock.timers.tick(50000);await flush()
 assert.deepEqual(counts,{balance:4,positions:4,history:4})
 document.hidden=true;t.mock.timers.tick(60000);await flush()
 assert.equal(counts.positions,4)
 document.hidden=false;panel.stopPolling();t.mock.timers.tick(60000);await flush()
 assert.equal(counts.positions,4)
})

test('protection changes sync the account once and ignore acknowledgements after an account switch',async()=>{
 for(const operation of ['saveProtection','cancelProtection']){
  for(const switchAccount of [false,true]){
   let acknowledge
   const panel=loadPanel({updatePositionProtection:()=>new Promise(resolve=>{acknowledge=resolve})})
   panel.protectionPosition={symbol:'BTC/USDT',side:'long'};panel.protectionPrice='70000'
   panel.contextKey='account-7'
   const syncs=[],opened=[]
   panel.refreshTradeData=async options=>syncs.push(options)
   panel.openProtection=async position=>opened.push(position)
   const pending=panel[operation]({id:'protection-1',kind:'tp'})
   if(switchAccount)panel.contextKey='account-8'
   acknowledge({data:{}});await pending
   assert.equal(syncs.length,switchAccount?0:1)
   assert.equal(opened.length,switchAccount?0:1)
   if(!switchAccount)assert.deepEqual(syncs[0],{freshPositions:true})
   assert.equal(panel.submitting,false)
  }
 }
})

test('full close retries only the server-confirmed remainder and refreshes uncached positions',async()=>{
 const sent=[],refreshes=[]
 const replies=[{close_complete:false,retry_close_size:0.2},{close_complete:true,retry_close_size:0}]
 const panel=loadPanel({closePosition:async payload=>{sent.push(payload);return {data:replies.shift()}}})
 const position={symbol:'BTC/USDT',side:'short',size:1,mark_price:50000}
 panel.quickTradeStore.positions=[position]
 panel.refreshTradeData=async options=>refreshes.push(options)
 panel.schedulePostTradeRefresh=()=>{}
 panel.prepareClose(position)
 await panel.submitClosePosition()
 assert.deepEqual(sent.map(row=>row.size),[0,0.2])
 assert.equal(sent[1].position_side,'short')
 assert.equal(refreshes[0].freshPositions,true)
})

test('an unconfirmed close is never blindly retried',async()=>{
 for(const result of [{status:'submitted',retry_close_size:0},{close_complete:false,retry_close_size:0}]){
  let calls=0
  const panel=loadPanel({closePosition:async()=>{calls++;return {data:result}}})
  panel.refreshTradeData=async()=>{};panel.schedulePostTradeRefresh=()=>{}
  panel.prepareClose({symbol:'BTC/USDT',side:'short',size:1})
  await panel.submitClosePosition()
  assert.equal(calls,1)
 }
})

test('persistent refresh errors stay visible until a successful response and positions bypass cache after trades',async()=>{
 let finish,request
 const panel=loadPanel({getBalance:()=>new Promise(resolve=>{finish=resolve}),getHistory:async()=>({data:[]}),getPosition:async params=>{request=params;return {data:[]}}})
 panel.contextKey=JSON.stringify([7,'swap','BTC/USDT','','',''])
 panel.dataError='audit.loadFailed'
 const pending=panel.refreshTradeData({freshPositions:true})
 assert.equal(panel.dataError,'audit.loadFailed')
 assert.equal(request.refresh,true)
 finish({data:{available:100}});await pending
 assert.equal(panel.dataError,'')
})
test('switching accounts ignores slow old balance, history and positions responses',async()=>{
 let resolveOld
 const old=new Promise(resolve=>{resolveOld=resolve})
 const api={getBalance:id=>id===7?old:Promise.resolve({data:{available:20}}),getHistory:async()=>({data:[]}),getPosition:async()=>({data:[]}),getAiDecisions:async()=>({data:[]})}
 const panel=loadPanel(api);const first=panel.refreshTradeData();panel.selectedCredentialId=8;await panel.refreshTradeData();resolveOld({data:{available:900}});await first
 assert.equal(panel.quickTradeStore.balance.available,20);assert.equal(panel.balanceReady,true)
})
test('failed balance refresh removes stale balance and cannot enable orders',async()=>{
 const panel=loadPanel({getBalance:async()=>{throw new Error('offline')},getHistory:async()=>({data:[]}),getPosition:async()=>({data:[]}),getAiDecisions:async()=>({data:[]})})
 panel.quickTradeStore.balance={available:1000};panel.balanceReady=true;await panel.refreshTradeData()
 assert.equal(panel.balanceReady,false);assert.equal(panel.quickTradeStore.balance,null);assert.equal(panel.dataError,'audit.loadFailed')
})
test('successful balance response with an account issue disables quick trading',async()=>{
 const response={available:0,error:'BITGET_UTA_HYBRID_BALANCE_UNAVAILABLE',error_hint_key:'quickTrade.errorHints.bitgetUnifiedAccount'}
 const panel=loadPanel({getBalance:async()=>({data:response}),getHistory:async()=>({data:[]}),getPosition:async()=>({data:[]})})
 panel.quickTradeStore.balance={available:1000};panel.balanceReady=true;await panel.refreshTradeData()
 assert.equal(panel.quickTradeStore.balance,null)
 assert.equal(panel.balanceReady,false)
 assert.equal(panel.dataError,'quickTrade.errorHints.bitgetUnifiedAccount')
})
test('balance account issues support active market legs and all mobile locales',()=>{
 const issue=balanceIssue({swap:{error:'unavailable',error_hint_key:'quickTrade.errorHints.bitgetUnifiedAccount'}},'swap')
 assert.equal(issue.message,'unavailable')
 assert.equal(localizedBalanceIssue(issue,key=>`translated:${key}`,()=>true),'translated:quickTrade.errorHints.bitgetUnifiedAccount')
 const keys=Object.keys(exchangeAccountErrors['en-US'])
 for(const locale of ['zh-CN','zh-TW','en-US','ja-JP','ko-KR']){
  assert.deepEqual(Object.keys(exchangeAccountErrors[locale]),keys)
  assert.ok(Object.values(exchangeAccountErrors[locale]).every(value=>typeof value==='string'&&value.length>0))
 }
})
test('quick trade submits immediately without opening a confirmation dialog',async()=>{
 let calls=0,dialogs=0;const panel=loadPanel({placeOrder:async()=>calls++},async()=>{dialogs++;throw 'cancel'})
 panel.balanceReady=true;panel.quickTradeStore.balance={available:500};await panel.submitOrder('buy');assert.equal(calls,1);assert.equal(dialogs,0);assert.equal(panel.submitting,false)
})

test('order acknowledgement releases submit state before a slow account refresh completes',async()=>{
 let finishRefresh,started=false
 const panel=loadPanel({placeOrder:async()=>({data:{status:'submitted'}})})
 panel.balanceReady=true;panel.quickTradeStore.balance={available:500}
 panel.refreshTradeData=()=>{started=true;return new Promise(resolve=>{finishRefresh=resolve})}
 await panel.submitOrder('buy')
 assert.equal(started,true);assert.equal(panel.submitting,false)
 finishRefresh()
})

test('market sizing never sends an unverified order book price to the server',async()=>{
 for(const condition of ['fresh','stale','other-account','future']){
  let sent
  const panel=loadPanel({placeOrder:async payload=>{sent=payload;return {data:{status:'submitted'}}}})
  panel.balanceReady=true;panel.quickTradeStore.balance={available:500};panel.refreshTradeData=async()=>{}
  panel.orderBook={mid:65001};panel.orderBookReceivedAt=Date.now()+(condition==='future'?10000:condition==='stale'?-6000:-100)
  panel.orderBookContextKey=condition==='other-account'?'other':panel.orderBookFeedContext().contextKey
  await panel.submitOrder('buy')
  assert.equal(sent.reference_price,undefined,condition)
  assert.equal(sent.reference_price_at_ms,undefined,condition)
 }
})

test('background account refresh retains displayed values but blocks orders after a balance failure',async()=>{
 let rejectBalance
 const pending=new Promise((_,reject)=>{rejectBalance=reject})
 const api={getBalance:()=>pending,getHistory:async()=>({data:[]}),getPosition:async()=>({data:[]}),getAiDecisions:async()=>({data:[]})}
 const panel=loadPanel(api);panel.contextKey=JSON.stringify([7,'swap','BTC/USDT','','','']);panel.balanceReady=true;panel.quickTradeStore.balance={available:500}
 const refreshing=panel.refreshTradeData()
 assert.equal(panel.balanceReady,true);assert.equal(panel.activeBalanceAvailable,500);assert.equal(panel.form.amount,'100')
 rejectBalance(new Error('offline'));await refreshing
 assert.equal(panel.balanceReady,false);assert.equal(panel.activeBalanceAvailable,500);assert.equal(panel.form.amount,'100')
 assert.equal(panel.canSubmitSide('buy'),false);assert.equal(panel.canSubmitSide('sell'),false)
 assert.equal(panel.dataError,'audit.loadFailed')
})

test('spot sell percentage uses the base asset holdings rather than available USDT',()=>{
 const panel=loadPanel({});panel.marketType='spot';panel.quickTradeStore.balance={available:500};panel.quickTradeStore.positions=[{symbol:'BTC/USDT',quantity:0.01},{symbol:'ETH/USDT',quantity:10}]
 assert.equal(panel.availableForSide('sell'),0.01)
 assert.equal(panel.maxNotional('sell'),650)
 panel.setAmountByPercent(50,'sell');assert.equal(Number(panel.form.sell_quantity),0.005)
 assert.equal(panel.availableForSide('buy'),500)
 assert.equal(panel.maxNotional('buy'),500)
 panel.setAmountByPercent(50,'buy');assert.equal(Number(panel.form.amount),250)
})

test('spot quantity and amount modes calculate side-specific capacity',()=>{
 const panel=loadPanel({});panel.marketType='spot';panel.quickTradeStore.balance={available:650};panel.quickTradeStore.positions=[{symbol:'BTC/USDT',quantity:0.01}]
 panel.form.buy_input_mode='quantity';panel.form.sell_input_mode='amount';panel.form.buy_quantity='';panel.form.sell_amount=''
 assert.equal(panel.availableForSide('buy'),0.01);assert.equal(panel.availableForSide('sell'),650)
 panel.setAmountByPercent(50,'buy');panel.setAmountByPercent(50,'sell')
 assert.equal(Number(panel.form.buy_quantity),0.005);assert.equal(Number(panel.form.sell_amount),325)
})

test('perpetual buy and sell capacity is displayed as balance times leverage',()=>{
 const panel=loadPanel({});panel.quickTradeStore.balance={available:482.64};panel.form.leverage='5'
 assert.equal(panel.maxNotional('buy'),2413.2);assert.equal(panel.maxNotional('sell'),2413.2)
})
test('derivative position values preserve exchange mark PnL and contract units',()=>{
 const panel=loadPanel({});panel.livePrice=84374;panel.orderBookContractMultiplier=0.01
 const long={symbol:'BTC/USDT',side:'long',size:111.69,entry_price:75760.97,mark_price:75861,leverage:5,initial_margin:16946,unrealized_pnl:111.69}
 assert.equal(panel.positionMarkPrice(long),75861)
 assert.equal(panel.positionPnl(long),111.69)
 assert.ok(Math.abs(panel.positionPnlPercent(long)-(111.69/16946*100))<1e-9)
 assert.ok(Math.abs(panel.positionCost(long)-(111.69*75760.97*0.01))<1e-9)
 assert.ok(Math.abs(panel.positionCurrentValue(long)-(111.69*75861*0.01))<1e-9)
 const inferred={...long,contract_multiplier:undefined,notional_usdt:111.69*75861*0.01}
 panel.orderBookContractMultiplier=0
 assert.ok(Math.abs(panel.positionContractMultiplier(inferred)-0.01)<1e-9)
 panel.livePrice=0
 assert.equal(panel.positionMarkPrice(long),75861)
 assert.equal(panel.positionPnl(long),111.69)
})
test('realized PnL is shown only for derivative closing trades',()=>{
 const panel=loadPanel({})
 assert.equal(panel.showRealizedPnl({market_type:'swap',is_close:true,realized_pnl:0}),true)
 assert.equal(panel.showRealizedPnl({market_type:'swap',is_close:true,realized_pnl:null}),false)
 assert.equal(panel.showRealizedPnl({market_type:'spot',is_close:true,realized_pnl:12}),false)
 assert.equal(panel.historySideText({market_type:'spot',side:'sell'}),'chart_trade.sell')
 assert.equal(panel.historySideText({market_type:'swap',is_close:true,close_side:'short'}),'chart_trade.close_short')
})

test('mobile current orders hides a market order only after the position snapshot confirms it',()=>{
 const panel=loadPanel({})
 panel.quickTradeStore.history=[{id:41,status:'submitted',order_type:'market',symbol:'BTC/USDT'}]
 panel.rememberMarketOrderConfirmation(41,'long',0,'increase')
 assert.equal(panel.openOrders.length,1)
 panel.quickTradeStore.positions=[{symbol:'BTC/USDT',side:'long',size:0.01}]
 assert.equal(panel.openOrders.length,0)
 panel.quickTradeStore.history=[{id:42,status:'submitted',order_type:'limit',symbol:'BTC/USDT'}]
 panel.rememberMarketOrderConfirmation(42,'long',0,'increase')
 assert.equal(panel.openOrders.length,1)
})

test('direct buy and sell actions send their own side without resetting the entered limit order',async()=>{
 for(const side of ['buy','sell']){
  const sent=[]
  const api={placeOrder:async payload=>sent.push(payload),getBalance:async()=>({data:{available:500}}),getHistory:async()=>({data:[]}),getPosition:async()=>({data:[]}),getAiDecisions:async()=>({data:[]})}
  const panel=loadPanel(api);panel.balanceReady=true;panel.quickTradeStore.balance={available:500};panel.form={...form,order_type:'limit',price:'65000',tp_price:'',sl_price:''}
  await panel.submitOrder(side)
  assert.equal(sent.length,1);assert.equal(sent[0].side,side);assert.equal(sent[0].order_type,'limit');assert.equal(sent[0].price,65000);assert.equal(sent[0].amount,100)
 }
})
test('position close supports full, quantity, amount and limit orders without another confirmation',async()=>{
 const sent=[]
 const panel=loadPanel({closePosition:async payload=>{sent.push(payload);return {data:{trade_id:sent.length}}}},async()=>{throw new Error('confirmation should not open')})
 const position={symbol:'BTC/USDT',side:'long',size:1,mark_price:50000,entry_price:48000}
 panel.quickTradeStore.positions=[position]
 panel.refreshTradeData=async()=>{}
 panel.schedulePostTradeRefresh=()=>{}

 panel.prepareClose(position,'market')
 await panel.submitClosePosition()
 assert.equal(sent[0].order_type,'market')
 assert.equal(sent[0].size,0)

 panel.prepareClose(position,'market')
 panel.selectCloseSizeMode('quantity')
 panel.closeValue='0.25'
 await panel.submitClosePosition()
 assert.equal(sent[1].size,0.25)

 panel.prepareClose(position,'market')
 panel.selectCloseSizeMode('amount')
 panel.closeValue='12500'
 await panel.submitClosePosition()
 assert.equal(sent[2].size,0.25)

 panel.prepareClose(position,'limit')
 panel.closePrice='51000'
 panel.selectCloseSizeMode('amount')
 panel.closeValue='10200'
 await panel.submitClosePosition()
 assert.equal(sent[3].order_type,'limit')
 assert.equal(sent[3].price,51000)
 assert.equal(sent[3].size,0.2)
})
test('system-tracked full close lets the backend resolve its own tracked quantity',async()=>{
 let sent
 const panel=loadPanel({closePosition:async payload=>{sent=payload;return {data:{}}}})
 const position={symbol:'BTC/USDT',side:'long',size:2,mark_price:50000}
 panel.quickTradeStore.positions=[position]
 panel.closeScope='system_tracked'
 panel.refreshTradeData=async()=>{}
 panel.schedulePostTradeRefresh=()=>{}
 panel.prepareClose(position,'market')
 await panel.submitClosePosition()
 assert.equal(sent.close_scope,'system_tracked')
 assert.equal(sent.size,0)
})
test('partial close rejects quantities larger than the current position',()=>{
 const panel=loadPanel({})
 const position={symbol:'BTC/USDT',side:'long',size:1,mark_price:50000}
 panel.prepareClose(position,'market')
 panel.selectCloseSizeMode('amount')
 panel.closeValue='50001'
 assert.equal(panel.closeValidationKey(),'chart_trade.close_size_exceeds')
 assert.equal(panel.canSubmitClose(),false)
})
import {rankStrategies,strategyCurrency,contractChanged} from '../../src/utils/strategyDisplay.js'
test('conservative strategy ranking uses drawdown magnitude and places missing results last',()=>{
 const items=[{id:1,max_drawdown:-12.4,total_return:36.8},{id:2,max_drawdown:-4,total_return:10},{id:3,max_drawdown:null,total_return:null}]
 assert.deepEqual(rankStrategies(items,'stable').map(x=>x.id),[2,1,3]);assert.deepEqual(items.map(x=>x.id),[1,2,3]);assert.equal(rankStrategies(items,'balanced')[0].id,1)
})
test('strategy totals preserve quote currencies and do not assume every asset is USD',()=>{
 assert.equal(strategyCurrency({symbol:'BTC/USDT'}),'USDT');assert.equal(strategyCurrency({market:'AStock',symbol:'600519.SH'}),'CNY');assert.equal(strategyCurrency({symbol:'SPY'}),'')
})

test('editing detects a changed instrument, frequency or market type before adopting a source',()=>{
 const deployed={symbol:'BTC/USDT',timeframe:'1m',marketType:'swap'}
 assert.equal(contractChanged(deployed,{symbol:'ETH/USDT',timeframe:'15m',marketType:'spot'}),true)
 assert.equal(contractChanged(deployed,{...deployed,timeframe:'1M'}),true)
 assert.equal(contractChanged(null,deployed),false)
})


test('background refresh preserves an actionable order error until the account context changes',async()=>{
 const api={getBalance:async()=>({data:{available:500}}),getHistory:async()=>({data:[]}),getPosition:async()=>({data:[]}),getAiDecisions:async()=>({data:[]}),placeOrder:async()=>{throw Object.assign(new Error('400'),{localizedMessage:'quantity: Unknown field.'})}}
 const panel=loadPanel(api);await panel.refreshTradeData();await panel.submitOrder('buy')
 assert.equal(panel.orderError,'quantity: Unknown field.')
 await panel.refreshTradeData();assert.equal(panel.orderError,'quantity: Unknown field.')
 panel.selectedCredentialId=8;await panel.refreshTradeData();assert.equal(panel.orderError,'')
})
