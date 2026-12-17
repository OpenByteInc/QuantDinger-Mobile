<template>
  <section v-show="!inline || blocked" ref="root" class="forthright-unlock" :class="{ unlocked: phase === 'unlocked' }">
    <div class="unlock-heading">
      <van-icon :name="phase === 'unlocked' ? 'passed' : 'shield-o'" size="24" />
      <div><strong>{{ t(phase === 'unlocked' ? 'brokerAccounts.forthright.unlocked' : 'brokerAccounts.forthright.unlockTitle') }}</strong><p v-if="phase === 'unlocked'">{{ t('brokerAccounts.forthright.authorizationRecorded') }}</p><p v-else>{{ t(phase === 'verify' ? 'brokerAccounts.forthright.secondAuthRequired' : 'brokerAccounts.forthright.unlockHelp') }}</p></div>
    </div>
    <label v-if="phase !== 'unlocked'" class="unlock-label">
      {{ t('brokerAccounts.forthright.oncePassword') }}
      <input v-model="password" type="password" autocomplete="off" class="unlock-password"
        :disabled="busy" maxlength="256" @keydown.enter.prevent="unlock('')" />
    </label>
    <van-button size="small" plain :loading="busy" @click="unlock('')">{{ t(phase === 'unlocked' ? 'brokerAccounts.forthright.reverify' : 'brokerAccounts.forthright.unlock') }}</van-button>
    <form v-if="phase === 'verify'" class="unlock-code" @submit.prevent="unlock(code)">
      <label :for="`forthright-sms-${credentialId}`">{{ t('brokerAccounts.forthright.smsCode') }}</label>
      <div><input :id="`forthright-sms-${credentialId}`" v-model="code" :disabled="busy" maxlength="12" inputmode="numeric" autocomplete="one-time-code" :placeholder="t('brokerAccounts.forthright.smsCode')" /><van-button type="primary" size="small" native-type="submit" :disabled="!code.trim()" :loading="busy">{{ t('brokerAccounts.forthright.verify') }}</van-button></div>
    </form>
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
function setBlocked(value) {
  blocked.value = value
  emit('blocked', value)
}
let requestId = 0, alive = true
watch(() => props.credentialId, () => {
  requestId++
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
    if (phase.value !== nextPhase) { code.value = ''; message.value = '' }
    phase.value = nextPhase
    if (nextPhase === 'unlocked') password.value = ''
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
  } finally { if (currentRequest === requestId) busy.value = false }
}
</script>
<style scoped>
.forthright-unlock .unlock-label { display: block; color: var(--text-2); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.unlock-password { display: block; margin-top: 5px; box-sizing: border-box; min-width: 0; width: 100%; padding: 10px; border: 1px solid var(--border); border-radius: 8px; color: var(--text); background: var(--bg); font-size: 16px; margin-bottom: 10px; }
.forthright-unlock { margin: 14px 0; padding: 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-elevated); }
.unlock-heading { display: flex; align-items: flex-start; gap: 10px; }
.unlock-heading > .van-icon { color: var(--accent); flex-shrink: 0; }
.unlock-heading > div { min-width: 0; overflow-wrap: anywhere; }
.forthright-unlock > button { min-height: 44px; height: 44px; padding: 10px 14px; white-space: normal; }
.unlocked .unlock-heading > .van-icon { color: var(--up); }
.unlock-heading strong { font-size: 13px; font-weight: 600; }
.unlock-heading p { margin: 5px 0 12px; color: var(--text-2); font-size: 12px; line-height: 1.6; }
.unlock-code { margin-top: 14px; }
.unlock-code label { display: block; margin-bottom: 8px; color: var(--text-2); font-size: 12px; }
.unlock-code > div { display: flex; gap: 8px; }
.unlock-code input { flex: 1; min-width: 0; width: 100%; min-height: 44px; font-size: 16px; border: 1px solid var(--border); border-radius: 7px; padding: 9px; color: var(--text); background: var(--bg); letter-spacing: 2px; }
.unlock-code button { flex-shrink: 0; max-width: 45%; min-height: 44px; height: 44px; border-radius: 7px; white-space: normal; overflow-wrap: anywhere; }
.unlock-error { margin: 12px 0 0; color: var(--down); font-size: 12px; line-height: 1.6; }
</style>
