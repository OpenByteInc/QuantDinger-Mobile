<template>
  <section v-show="!inline || blocked" ref="root" class="forthright-unlock" :class="{ disclosure: !inline, compact: inline, unlocked: phase === 'unlocked' }">
    <button v-if="!inline" type="button" class="unlock-toggle" :aria-expanded="expanded" :disabled="busy"
      :aria-controls="`unlock-panel-${credentialId}`" @click="togglePanel">
      <van-icon :name="phase === 'unlocked' ? 'passed' : 'shield-o'" size="19" />
      <strong>{{ t(phase === 'unlocked' ? 'brokerAccounts.forthright.unlocked' : 'brokerAccounts.forthright.unlockTitle') }}</strong>
      <span v-if="phase === 'verify'">{{ t('brokerAccounts.forthright.smsCode') }}</span>
      <van-icon :name="expanded ? 'arrow-up' : 'arrow-down'" />
    </button>
    <div v-show="inline || expanded" :id="`unlock-panel-${credentialId}`" class="unlock-panel">
      <div v-if="inline" class="unlock-step">
        <van-icon name="shield-o" size="18" />
        <strong>{{ t('brokerAccounts.forthright.unlockTitle') }}</strong>
        <button v-if="phase === 'verify'" type="button" :disabled="busy" @click="toggleRetry">
          {{ t(retryOpen ? 'brokerAccounts.forthright.smsCode' : 'brokerAccounts.forthright.requestAgain') }}
          <van-icon name="arrow" />
        </button>
      </div>
      <div v-else class="unlock-heading">
        <p v-if="phase === 'unlocked'">{{ t('brokerAccounts.forthright.authorizationRecorded') }}</p>
        <p v-else>{{ t(phase === 'verify' ? 'brokerAccounts.forthright.secondAuthRequired' : 'brokerAccounts.forthright.unlockHelp') }}</p>
      </div>
      <template v-if="!inline || phase !== 'verify' || retryOpen">
        <label v-if="!inline || phase !== 'unlocked'" class="unlock-label">
          {{ t('brokerAccounts.forthright.oncePassword') }}
          <input v-model="password" type="password" autocomplete="off" class="unlock-password"
            :disabled="busy" maxlength="256" @keydown.enter.prevent="unlock('')" />
          <span v-if="password">{{ t('brokerAccounts.forthright.saveTradePassword') }}</span>
        </label>
        <van-button size="small" plain :loading="busy" @click="unlock('')">{{ t(phase === 'unlocked' ? 'brokerAccounts.forthright.reverify' : 'brokerAccounts.forthright.unlock') }}</van-button>
      </template>
      <form v-if="phase === 'verify' && !retryOpen" class="unlock-code" @submit.prevent="unlock(code)">
        <label v-if="!inline" :for="`forthright-sms-${credentialId}`">{{ t('brokerAccounts.forthright.smsCode') }}</label>
        <div>
          <input :id="`forthright-sms-${credentialId}`" v-model="code" :disabled="busy" maxlength="12" inputmode="numeric"
            autocomplete="one-time-code" :aria-label="t('brokerAccounts.forthright.smsCode')" :placeholder="t('brokerAccounts.forthright.smsCode')" />
          <van-button type="primary" size="small" native-type="submit" :disabled="!code.trim()" :loading="busy">{{ t('brokerAccounts.forthright.verify') }}</van-button>
        </div>
      </form>
    </div>
    <p v-if="message" class="unlock-error" role="alert">{{ message }}</p>
  </section>
</template>
<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { brokerApi } from '@/api'
import { startVisiblePolling } from '@/utils/visiblePolling'
const emit = defineEmits(['blocked'])
const props = defineProps({ inline: Boolean, credentialId: { type: Number, required: true }, refreshVersion: { type: Number, default: 0 } })
const { t } = useI18n()
const root = ref(null), code = ref(''), message = ref(''), busy = ref(false), checking = ref(false), phase = ref('idle')
const password = ref(''), blocked = ref(false)
const expanded = ref(false)
const retryOpen = ref(false)
function toggleRetry() {
  if (busy.value || !props.inline || phase.value !== 'verify') return
  retryOpen.value = !retryOpen.value
  password.value = ''
  code.value = ''
  message.value = ''
}
function togglePanel() {
  if (busy.value) return
  expanded.value = !expanded.value
  if (!expanded.value) {
    password.value = ''
    code.value = ''
  }
}
function setBlocked(value) {
  blocked.value = value
  emit('blocked', value)
}
let requestId = 0, alive = true
watch(() => props.credentialId, () => {
  requestId++
  retryOpen.value = false
  expanded.value = false
  password.value = ''; setBlocked(false)
  code.value = ''; message.value = ''; phase.value = 'idle'; busy.value = false; checking.value = false
  return restore()
}, { immediate: true })
watch(() => props.refreshVersion, () => restore())
const stopPolling = startVisiblePolling(restore, {
  enabled: () => !busy.value && !checking.value && root.value?.getClientRects().length > 0
})
onBeforeUnmount(() => { alive = false; requestId++; stopPolling(); code.value = ''; password.value = '' })
async function restore() {
  if (busy.value || !alive) return
  const selectedId = props.credentialId
  const currentRequest = ++requestId
  checking.value = true
  try {
    const response = await brokerApi.authorization(selectedId)
    const data = response.data
    if (!alive || props.credentialId !== selectedId || currentRequest !== requestId) return
    if (!data) throw new Error('brokerAccounts.accountLoadFailed')
    const nextPhase = data.state === 'verified' ? 'unlocked' : data.state === 'needs_sms' ? 'verify' : 'idle'
    if (phase.value !== nextPhase) {
      retryOpen.value = false
      password.value = ''
      code.value = ''; message.value = ''
      if (nextPhase === 'verify') expanded.value = true
    }
    phase.value = nextPhase
    setBlocked(nextPhase === 'verify' || (nextPhase === 'idle' && Boolean(data.checked_at)))
  } catch (error) {
    if (alive && props.credentialId === selectedId && currentRequest === requestId) message.value = t('brokerAccounts.accountLoadFailed')
  } finally { if (currentRequest === requestId) checking.value = false }
}
async function unlock(smsCode) {
  if (busy.value || !alive) return
  const selectedId = props.credentialId
  const currentRequest = ++requestId
  checking.value = false
  busy.value = true; message.value = ''
  try {
    const once = smsCode ? '' : password.value
    password.value = ''; code.value = ''
    const response = await brokerApi.unlock(selectedId, smsCode.trim(), once)
    if (!alive || props.credentialId !== selectedId || currentRequest !== requestId) return
    code.value = ''
    const state = response.data?.authorization?.state || 'verified'
    phase.value = state === 'verified' ? 'unlocked' : state === 'needs_sms' ? 'verify' : 'idle'
    setBlocked(state !== 'verified')
  } catch (error) {
    if (!alive || props.credentialId !== selectedId || currentRequest !== requestId) return
    const key = error.response?.data?.error || error.message || 'brokerAccounts.orderFailed'
    setBlocked(true)
    if (key === 'brokerAccounts.forthright.secondAuthRequired' || key === 'brokerAccounts.forthright.smsRejected') {
      phase.value = 'verify'
      if (smsCode) message.value = t('brokerAccounts.forthright.smsRejected')
    } else { phase.value = 'idle'; message.value = error.localizedMessage || t(key) }
  } finally {
    if (currentRequest === requestId) {
      retryOpen.value = false
      busy.value = false
    }
  }
}
</script>
<style scoped>
.unlock-label span { display: block; margin-bottom: 10px; }
.forthright-unlock .unlock-label { display: block; color: var(--text-2); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.unlock-password { display: block; margin-top: 5px; box-sizing: border-box; min-width: 0; width: 100%; padding: 10px; border: 1px solid var(--border); border-radius: 8px; color: var(--text); background: var(--bg); font-size: 16px; margin-bottom: 10px; }
.forthright-unlock { margin: 14px 0; padding: 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-elevated); }
.forthright-unlock.disclosure { margin: 0 0 12px; padding: 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: transparent; }
.unlock-toggle { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 46px; padding: 6px 0; border: 0; background: transparent; color: var(--text); text-align: start; font: inherit; }
.unlock-toggle strong { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.unlock-toggle span { color: var(--v2-orange); font-size: 12px; max-width: 45%; }
.unlock-toggle > .van-icon:first-child { color: var(--accent); }
.unlock-toggle > .van-icon:last-child { font-size: 14px; color: var(--text-2); }
.disclosure .unlock-panel { padding-bottom: 12px; }
.disclosure .unlock-panel > button { width: 100%; }
.disclosure .unlock-heading p { margin: 0 0 8px; }
.disclosure .unlock-error { margin: 0 0 10px; }
.unlock-heading p { color: var(--text-2); font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
.unlock-panel > button { min-height: 44px; height: auto; padding: 10px 14px; white-space: normal; }
.unlocked .unlock-toggle > .van-icon:first-child { color: var(--up); }
.unlock-code { margin-top: 14px; }
.unlock-code label { display: block; margin-bottom: 8px; color: var(--text-2); font-size: 12px; }
.unlock-code > div { display: flex; gap: 8px; }
.unlock-code input { flex: 1; min-width: 0; width: 100%; min-height: 44px; font-size: 16px; border: 1px solid var(--border); border-radius: 7px; padding: 9px; color: var(--text); background: var(--bg); letter-spacing: 2px; }
.unlock-code button { flex-shrink: 0; max-width: 45%; min-height: 44px; height: 44px; border-radius: 7px; white-space: normal; overflow-wrap: anywhere; }
.unlock-error { margin: 12px 0 0; color: var(--down); font-size: 12px; line-height: 1.6; }
.forthright-unlock.compact {
  margin: 0 0 4px;
  padding: 2px 12px 12px;
  border: 0;
  border-radius: 12px;
  background: var(--v2-surface-2);
}
.unlock-step, .unlock-step button { display: flex; align-items: center; gap: 6px; min-height: 42px; }
.unlock-step { color: var(--v2-text); overflow-wrap: anywhere; }
.unlock-step > .van-icon { color: var(--accent-ink); }
.unlock-step strong { font-size: 13px; font-weight: 600; }
.unlock-step button {
  margin-inline-start: auto;
  max-width: 48%;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--accent-ink);
  font-size: 12px;
  text-align: end;
}
.unlock-step button .van-icon { font-size: 11px; }
.compact .unlock-code { margin-top: 0; }
.compact input { background: var(--v2-surface); border-radius: 8px; box-sizing: border-box; min-height: 44px; }
.compact input:focus { outline: 2px solid var(--accent-ink); outline-offset: -2px; }
.compact .unlock-code input::placeholder { letter-spacing: normal; font-size: 13px; color: var(--v2-muted); }
.compact .unlock-code input:placeholder-shown { text-overflow: ellipsis; }
.compact .unlock-code button { min-width: 28%; padding: 8px 12px; height: auto; font-size: 13px; font-weight: 600; }
.compact .unlock-password { margin: 4px 0 8px; }
.compact .unlock-panel > button {
  width: 100%;
  color: var(--accent-ink);
  background: var(--v2-surface);
  border: 1px solid var(--v2-line);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
}
.compact .unlock-error { margin-top: 8px; overflow-wrap: anywhere; }
</style>
