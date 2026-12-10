import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {computed,reactive,ref} from 'vue'
import {stockSymbolsMatch,stockFillRows} from '../../src/utils/stockRecords.js'
import {validateAlpacaOrder} from '../../src/utils/alpacaOrder.js'
import {watchlistAssetKey} from '../../src/utils/watchlistAssets.js'

test('mobile fills preserve allocated fees, currency and pending evidence', () => {
  const rows = stockFillRows([
    { filled_qty: 100, commission: 65.48, commission_ccy: 'HKD', fee_status: 'actual' },
    { filled_qty: 1, fee_amount: 0, fee_currency: 'USD', fee_status: 'actual_zero' },
    { filled_qty: 20, fee_status: 'pending' }
  ])
  assert.equal(rows[0].fee_amount, 65.48)
  assert.equal(rows[0].fee_currency, 'HKD')
  assert.equal(rows[1].fee_amount, 0)
  assert.equal(rows[1].fee_status, 'actual_zero')
  assert.equal(rows[2].fee_amount, undefined)
})

test('mobile strategy fees do not present pending fees as zero', () => {
  const source = readFileSync(new URL('../../src/views/trading/StrategyDetail.vue', import.meta.url), 'utf8')
  const method = source.match(/tradeFeeText\(item\) \{([\s\S]*?)\n    \}/)[1]
  const format = new Function('item', method)
  const context = { currency: 'HKD', finite: v => v == null ? null : Number(v), money: v => Number(v).toFixed(2) }
  assert.equal(format.call(context, { commission_quote: 65.48, fee_status: 'actual' }), '65.48 HKD')
  assert.equal(format.call(context, { commission: 0, fee_status: 'pending' }), '—')
  assert.equal(format.call(context, { commission: 0, fee_status: 'actual_zero' }), '0.00 HKD')
})

test('HK-prefixed saved selections match fills and canonical search results', () => {
  assert.ok(stockSymbolsMatch('HK07709', '07709.HK', 'HKStock', 'forthright'))
  assert.ok(!stockSymbolsMatch('HK07709', '07709.HK', 'USStock', 'alpaca'))
  assert.equal(watchlistAssetKey({asset_id:1,market:'HKStock',symbol:'HK07709'}),
    watchlistAssetKey({asset_id:2,market:'HKStock',symbol:'07709'}))
})

const script=readFileSync(new URL('../../src/components/AlpacaTradePanel.vue',import.meta.url),'utf8')
  .split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
import { progressiveRefresh } from '../../src/utils/progressiveRefresh.js'

function panel(api) {
  return new Function('deps',`const {computed,reactive,ref,stockSymbolsMatch,stockFillRows,alpacaApi,progressiveRefresh}=deps;
    const watch=()=>{},onMounted=()=>{},onBeforeUnmount=()=>{},onActivated=()=>{},onDeactivated=()=>{};
    const defineExpose=()=>{};
    const defineProps=()=>({symbol:'BRK/B'}),defineEmits=()=>()=>{};
    const useI18n=()=>({t:key=>key,te:()=>false}),useRoute=()=>({query:{}}),useRouter=()=>({});
    ${script}
    return {refresh,selectedId,account,ready,error,positions,orders,openOrders,symbolPositions,visibleOrders,activeTab};
  `)({computed,reactive,ref,stockSymbolsMatch,stockFillRows,alpacaApi:api,progressiveRefresh})
}

test('Alpaca history uses fills while pending orders remain separately available',async()=>{
  const calls=[]
  const vm=panel({
    account:async()=>({data:{buying_power:1000}}),
    positions:async()=>({data:[{symbol:'BRK.B',quantity:3},{symbol:'BRKB',quantity:20}]}),
    fills:async params=>{calls.push(params);return {data:[{id:'fill',symbol:'BRK.B',filled_qty:1,filled_avg_price:200},{id:'empty',filled_qty:0}]}},
    orders:async params=>{assert.equal(params.status,'open');return {data:[{id:'pending',symbol:'BRK.B',quantity:2}]}}
  })
  vm.selectedId.value='7'
  await vm.refresh()
  assert.deepEqual(calls,[{credential_id:7,symbol:'BRK/B',limit:100}])
  assert.equal(vm.symbolPositions.value.length,1)
  vm.activeTab.value='history'
  assert.equal(vm.visibleOrders.value[0].quantity,1)
  assert.equal(vm.visibleOrders.value[0].id,'fill')
  vm.activeTab.value='orders'
  assert.equal(vm.visibleOrders.value[0].id,'pending')
})

test('Alpaca share-class aliases also protect sell inventory and pending orders',()=>{
  const order={credential_id:7,symbol:'BRK.B',side:'sell',quantity:1,orderType:'market'}
  const ctx={ready:true,account:{},price:200,positions:[{symbol:'BRK/B',quantity:2}]}
  assert.equal(validateAlpacaOrder(order,ctx),'')
  assert.equal(validateAlpacaOrder(order,{...ctx,openOrders:[{symbol:'BRK/B',side:'sell'}]}),'account_ui.sellAvailable')
  assert.equal(validateAlpacaOrder(order,{...ctx,positions:[{symbol:'BRKB',quantity:20}]}),'account_ui.sellAvailable')
})

const flushRefresh = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }

test('Alpaca readiness does not wait for history but requires a valid account',async()=>{
  let finishHistory
  let accountData={buying_power:1000}
  const vm=panel({
    account:async()=>({data:accountData}),positions:async()=>({data:[]}),orders:async()=>({data:[]}),
    fills:()=>new Promise(resolve=>{finishHistory=resolve})
  })
  vm.selectedId.value='7'
  const first=vm.refresh()
  await flushRefresh()
  assert.equal(vm.ready.value,true)
  finishHistory({data:[]})
  await first
  accountData=null
  const second=vm.refresh()
  await flushRefresh()
  assert.equal(vm.ready.value,false)
  assert.equal(vm.account.value,null)
  finishHistory({data:[]})
  await second
})

test('Alpaca account switching discards old results and errors while history is pending',async()=>{
  let finishAccount,rejectHistory
  const vm=panel({
    account:({credential_id:id})=>id===7?new Promise(resolve=>{finishAccount=resolve}):Promise.resolve({data:{buying_power:2000}}),
    positions:async()=>({data:[]}),orders:async()=>({data:[]}),
    fills:({credential_id:id})=>id===7?new Promise((_resolve,reject)=>{rejectHistory=reject}):Promise.resolve({data:[]})
  })
  vm.selectedId.value='7'
  const first=vm.refresh()
  vm.selectedId.value='8'
  await vm.refresh()
  finishAccount({data:{buying_power:1}})
  rejectHistory(new Error('old account failure'))
  await first
  assert.equal(vm.account.value.buying_power,2000)
  assert.equal(vm.ready.value,true)
  assert.equal(vm.error.value,'')
})
