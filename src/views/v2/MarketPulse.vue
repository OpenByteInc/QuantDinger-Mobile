<template>
  <section class="market-pulse" :aria-label="t('assetHome.marketOverview')" :aria-busy="loading">
    <div class="market-head">
      <div class="market-meta">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <ellipse cx="12" cy="12" rx="4.5" ry="10" />
          <path d="M2 12h20M4 6.5Q12 10 20 6.5M4 17.5Q12 14 20 17.5" />
        </svg>
        <h2>{{ t('assetHome.marketOverview') }}</h2>
        <span v-if="failed && quotes.length" class="down">{{ t('v2.strategy.marketDataDelayed') }}</span>
        <time v-if="updated" :datetime="updated.toISOString()">{{ updated.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) }}</time>
      </div>
      <div class="market-switch" role="group" :aria-label="t('assetHome.marketOverview')">
        <button v-for="(label, kind) in groups" :key="kind" type="button"
          :aria-pressed="group === kind" @click="group = kind">{{ t('assetHome.' + label) }}</button>
      </div>
    </div>
    <ul v-if="quotes.length" :class="{ 'index-grid': group === 'indices' && quotes.length === 6 }" :aria-label="t('assetHome.' + groups[group])">
      <li v-for="quote in quotes" :key="quote.key">
        <span class="quote-name">{{ quote.label }}</span>
        <strong>{{ quote.price }} <small v-if="quote.unit">{{ quote.unit }}</small></strong>
        <span class="move" :class="quote.tone">{{ quote.change }}</span>
      </li>
    </ul>
    <div v-else class="market-empty" role="status">
      {{ t(loading ? 'assetHome.loading' : 'assetHome.noQuotes') }}
      <button v-if="!loading" type="button" @click="loadGlobalIndices">{{ t('assetHome.refresh') }}</button>
    </div>
  </section>
</template>

<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { globalMarketApi } from '@/api'
import { marketQuotes, quoteDate } from '../asset-overview/marketQuotes.mjs'

const { t, locale } = useI18n()
const groups = { indices: 'indexDay', forex: 'fxDay', commodities: 'commoditiesDay', crypto: 'cryptoDay' }
const group = ref('indices')
const cacheKey = 'qd-mobile-global-markets'
const feed = ref(readSession(cacheKey) || readSession('qd-mobile-global-indices') || {})
const quotes = computed(() => marketQuotes(feed.value[group.value], group.value, locale.value))
const updated = computed(() => quoteDate(feed.value.timestamp))
const loading = ref(false)
const failed = ref(false)
let timer = null
let lastFetch = 0

function readSession (key) {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null') } catch { return null }
}

async function loadGlobalIndices () {
  if (loading.value) return
  loading.value = true
  lastFetch = Date.now()
  try {
    const { data } = await globalMarketApi.getOverview()
    if (!data || !Object.keys(groups).some(key => marketQuotes(data[key], key, locale.value).length)) {
      failed.value = true
      return
    }
    feed.value = data
    failed.value = false
    try { sessionStorage.setItem(cacheKey, JSON.stringify(data)) } catch {}
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function check () {
  if (!document.hidden && Date.now() - lastFetch >= 60000) void loadGlobalIndices()
}
function start () {
  if (timer != null) return
  check()
  timer = setInterval(check, 60000)
  document.addEventListener('visibilitychange', check)
}
function stop () {
  clearInterval(timer)
  timer = null
  document.removeEventListener('visibilitychange', check)
}

onMounted(start)
onActivated(start)
onDeactivated(stop)
onBeforeUnmount(stop)
defineExpose({ refresh: loadGlobalIndices, loading })
</script>

<style scoped>
.market-pulse { container-type:inline-size; border:1px solid var(--hairline); border-radius:var(--panel-radius); box-shadow:var(--panel-shadow); background:var(--sheet); padding:14px; margin:0 0 12px; }
.market-meta,.market-switch,.market-empty { display:flex; align-items:center; gap:6px; }
.market-meta { color:var(--sub); font-size:12px; flex-wrap:wrap; }
.market-meta svg { color:var(--action); }
time { margin-inline-start:auto; }
h2 { margin:0; color:var(--ink); font-size:16px; font-weight:600; line-height:1.4; }
.market-switch { gap:0; margin-top:3px; border-bottom:1px solid var(--hairline); }
button { font:inherit; font-size:13px; font-weight:500; border:none; background:none; color:var(--sub); min-height:40px; padding:4px; cursor:pointer; }
.market-switch button { position:relative; flex:1 1 auto; min-width:0; overflow-wrap:anywhere; line-height:1.3; }
.market-switch:lang(zh) button { flex-basis:0; }
button:focus-visible { outline:2px solid var(--action); outline-offset:1px; }
button[aria-pressed=true] { color:var(--action); font-weight:600; }
button[aria-pressed=true]::after { content:""; position:absolute; inset: auto 0 -1px; margin:auto; width:24px; height:2px; background:currentColor; border-radius:2px; }
ul { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px 16px; list-style:none; padding:0; margin:12px 0 0; }
li { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:end; gap:3px 4px; min-width:0; font-size:13px; line-height:1.3; overflow-wrap:anywhere; }
.quote-name { color:var(--sub); }
strong { grid-column:1/-1; font-size:17px; font-weight:600; letter-spacing:-.02em; }
strong small { font-size:11px; font-weight:400; color:var(--sub); letter-spacing:normal; }
.move { grid-area:1/2; font-size:12px; font-weight:550; color:var(--sub); }
.up { color:var(--green); }
.down { color:var(--red); }
.market-empty { color:var(--sub); font-size:13px; min-height:52px; }
.market-empty button { color:var(--action); }
@container (min-width: 300px) {
  .index-grid { grid-template-columns:repeat(3,minmax(0,1fr)); column-gap:0; margin-inline:-8px; }
  .index-grid li { grid-template-columns:minmax(0,1fr); grid-template-rows:1fr auto auto; justify-items:center; text-align:center; padding-inline:4px; }
  .index-grid li:not(:nth-child(3n+1)) { border-inline-start:1px solid var(--hairline); }
  .index-grid .move { grid-area:auto; }
  .index-grid strong { font-size:clamp(16px,5.25cqi,18px); }
}
@container (max-width: 320px) {
  ul { column-gap:12px; }
  li { font-size:12px; }
  .market-switch button { font-size:12px; padding-inline:2px; }
  strong { font-size:16px; }
}
@media (max-width:380px) { .market-pulse { padding-inline:11px; } }
@media (max-height:700px) {
  .market-pulse { padding-block:8px 10px; margin-bottom:10px; }
  ul { row-gap:7px; }
}
</style>
