<template>
  <div class="dinger-context">
    <span v-if="observation?.reason" class="dinger-context-empty">{{ t('dinger.observation.'+observation.reason) }}</span>
    <button v-else type="button" class="dinger-context-summary" :aria-label="t('dinger.details')" :aria-expanded="expanded" @click="expanded=true">
      <span>{{ t(focused?'dinger.eventContext':'dinger.latestContext') }}</span>
      <strong :class="`dinger-tone-${tone}`">{{ t('dinger.state.'+observation.state) }}</strong><van-icon name="arrow"/>
    </button>
    <van-popup v-model:show="expanded" position="bottom" round closeable teleport="body" class="dinger-info-sheet" :aria-label="t('dinger.details')">
      <template v-if="observation&&!observation.reason">
        <h3>{{ t('dinger.details') }}</h3>
        <strong class="dinger-verdict" :class="`dinger-tone-${tone}`">{{ t('dinger.state.'+observation.state) }}</strong>
        <p>{{ t('dinger.window') }} · {{ formatTime(observation.timestamp) }} UTC</p>
        <div class="dinger-metrics">
          <div><span>{{ t('dinger.total') }}</span><b>{{ formatQuantity(observation.volume) }}</b></div>
          <div><span>{{ t('dinger.activity') }}</span><b>{{ ratio(observation.activity) }}</b></div>
          <div><span>{{ t('dinger.change') }}</span><b :class="observation.move>0?'dinger-tone-up':observation.move<0?'dinger-tone-down':''">{{ change }}</b></div>
        </div>
        <p v-if="observation.retrace!==null">{{ t(observation.state==='upStall'?'dinger.giveback':'dinger.recovery') }} · {{ percent(observation.retrace) }}</p>
        <p class="dinger-evidence">{{ t('dinger.reason.'+observation.state) }}</p>
        <p v-if="historical&&!focused">{{ t('dinger.historyNote') }}</p>
        <details><summary>{{ t('dinger.inferred') }}</summary><p v-for="key in ['totalHelp','activityHelp','changeHelp']" :key="key">{{ t('dinger.'+key) }}</p></details>
        <button v-if="focused" type="button" class="dinger-return" @click="close">{{ t('dinger.returnOverview') }}</button>
      </template>
    </van-popup>
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
const props=defineProps({observation:{type:Object,required:true},focused:Boolean,historical:Boolean,formatPrice:{type:Function,required:true},formatQuantity:{type:Function,required:true},formatTime:{type:Function,required:true}})
const emit=defineEmits(['clear'])
const {t,locale}=useI18n()
const expanded=ref(false)
const tone=computed(()=>['buyer','upThin'].includes(props.observation?.state)?'up':['seller','downThin'].includes(props.observation?.state)?'down':['upStall','downStall','contested'].includes(props.observation?.state)?'stall':'neutral')
const change=computed(()=>props.observation.change===null?props.formatPrice(props.observation.move):new Intl.NumberFormat(locale.value,{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(props.observation.change))
const ratio=value=>new Intl.NumberFormat(locale.value,{maximumFractionDigits:2}).format(value)+'×'
const percent=value=>new Intl.NumberFormat(locale.value,{style:'percent',maximumFractionDigits:0}).format(value)
function open(){expanded.value=true}
function close(){expanded.value=false;emit('clear')}
watch(()=>props.focused,value=>{if(value)open()})
defineExpose({open,close})
</script>
<style scoped>
.dinger-context{flex-shrink:0;border-top:1px solid var(--dg-border);font-size:11px}
.dinger-context-summary{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;text-align:left;padding:6px 10px!important}
.dinger-context-summary>span{color:var(--dg-muted)}
.dinger-context-summary strong{font-size:11px;font-weight:600;white-space:normal}
.dinger-context-summary .van-icon{margin-left:auto}
.dinger-context-empty{display:block;padding:8px 10px;color:var(--dg-muted)}
.dinger-tone-up{color:var(--v2-green)}.dinger-tone-down{color:var(--v2-red)}.dinger-tone-stall{color:var(--v2-orange)}
.dinger-verdict{font-size:18px}
.dinger-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:16px 0;border-block:1px solid var(--v2-line)}
.dinger-metrics span{display:block;font-size:11px;color:var(--v2-muted)}
.dinger-metrics b{display:block;font-size:19px;font-weight:600;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.dinger-evidence{color:var(--v2-text)!important}
summary{min-height:44px;display:flex;align-items:center;color:var(--v2-muted);cursor:pointer}
</style>
