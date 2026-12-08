<template>
  <span v-if="usage" class="receipt"><button type="button" :aria-label="$t('ai_parity.usage')" @click="open = true">{{ usage.usage_complete ? format(usage.total_tokens) + ' Token' : $t('ai_parity.unknown') }}</button><span>{{ $t('ai_parity.charged', { count: credits }) }}</span><small v-if="usage.pending">{{ $t('ai_parity.pending') }}</small></span>
  <van-popup v-model:show="open" position="bottom" round teleport="body" class="receipt-sheet">
    <header><strong>{{ $t('ai_parity.usage') }}</strong><button type="button" :aria-label="$t('ai_parity.close')" @click="open = false"><van-icon name="cross" /></button></header>
    <div v-for="key in ['input','output','cache_read','cache_write']" :key="key" class="receipt-row"><span>{{ $t('ai_parity.' + key) }}</span><strong>{{ format(usage?.[key + '_tokens']) }}</strong></div>
    <p>{{ $t('ai_parity.calls', { count: usage?.calls ?? '—' }) }}</p><p v-if="!usage?.usage_complete">{{ $t('ai_parity.incomplete') }}</p>
  </van-popup>
</template>
<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatAiCredits } from '@/utils/aiUsageDisplay'
const props = defineProps({ usage: Object })
const { locale } = useI18n()
const open = ref(false)
const credits = computed(() => formatAiCredits(props.usage?.charged_credits, locale.value))
const format = value => value == null ? '—' : Number(value).toLocaleString(locale.value)
</script>
<style scoped>
.receipt{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:11px;color:var(--text-3);font-variant-numeric:tabular-nums}.receipt button{padding:4px 0;min-height:32px;border:0;background:none;color:inherit;text-decoration:underline dotted;text-underline-offset:3px}.receipt-sheet{padding:18px 20px calc(20px + env(safe-area-inset-bottom));background:var(--bg-elevated);color:var(--text);font-size:13px}.receipt-sheet header,.receipt-row{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:8px 0}.receipt-sheet header button{background:none;border:0;color:inherit;min-width:44px;min-height:44px}.receipt-sheet p{color:var(--text-2)}
</style>
