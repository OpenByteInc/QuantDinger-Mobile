<template>
  <section class="task-card" aria-live="polite">
    <header><button type="button" :aria-expanded="expanded" @click="expanded = !expanded"><van-loading v-if="active" size="14" /><van-icon v-else name="info-o" />{{ label(status) }}<van-icon :name="expanded ? 'arrow-up' : 'arrow-down'" /></button><button v-if="active || status === 'approval'" type="button" :disabled="pending" @click="act('cancel')">{{ $t('ai_parity.cancel') }}</button></header>
    <p v-if="error" role="alert">{{ $t('ai_parity.connection') }} <button type="button" @click="refresh">{{ $t('ai_parity.retry') }}</button></p>
    <p v-if="state.error || state.failure || failedSteps">{{ $t('ai_parity.partial') }}</p>
    <ol v-if="expanded"><li v-for="(event, index) in state.events || []" :key="index">{{ $t('ai_parity.steps') }} {{ index + 1 }} · {{ label(event.status) }}</li></ol>
    <div v-if="status === 'approval' && state.proposal" class="proposal"><strong>{{ state.proposal.title }}</strong><div v-for="(value, key) in state.proposal.changes" :key="key"><code>{{ key }}</code> {{ state.proposal.current?.[key] }} → {{ value }}</div><p>{{ state.proposal.hypothesis }}</p><p>{{ $t('ai_parity.approvalScope') }}</p><button type="button" :disabled="pending" @click="act('approve')">{{ $t('ai_parity.approve') }}</button></div>
    <div v-if="state.result"><strong>{{ $t('ai_parity.result') }}</strong><p>{{ $t('ai_parity.returnDelta') }} {{ delta(state.result.comparison?.returnDelta) }} · {{ $t('ai_parity.drawdownDelta') }} {{ delta(state.result.comparison?.drawdownDelta) }}</p><small>{{ $t('ai_parity.snapshot') }}</small></div>
  </section>
</template>
<script setup>
import { computed, onActivated, onDeactivated, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { aiChatApi } from '@/api'
const props = defineProps({ taskId: { type: String, required: true } })
const emit = defineEmits(['answer', 'usage'])
const { t, te } = useI18n()
const task = ref(null), error = ref(false), expanded = ref(false), pending = ref(false)
let timer, sequence = 0, alive = true
const state = computed(() => task.value?.state || {})
const status = computed(() => task.value?.status || 'queued')
const active = computed(() => ['queued', 'running', 'waiting'].includes(status.value))
const failedSteps = computed(() => state.value.events?.some(event => event.status === 'failed'))
const label = value => te('ai_parity.' + value) ? t('ai_parity.' + value) : t('ai_parity.task')
const delta = value => Number.isFinite(value) ? `${value > 0 ? '+' : ''}${value.toFixed(2)} ${t('ai_parity.pp')}` : '—'
async function refresh() {
  clearTimeout(timer); const current = ++sequence
  try {
    const response = await aiChatApi.getTask(props.taskId)
    if (!alive || current !== sequence) return
    task.value = response.data; error.value = false
    if (state.value.failure) emit('answer', t(state.value.error === 'researchTask.outputLimit' ? 'ai_parity.outputLimit' : 'ai_parity.taskError'))
    else if (state.value.answer) emit('answer', state.value.answer)
    else if (state.value.final_report?.answer || state.value.report?.answer) emit('answer', state.value.final_report?.answer || state.value.report?.answer)
    if (task.value?.ai_usage) emit('usage', task.value.ai_usage)
    if (active.value || status.value === 'approval') timer = setTimeout(refresh, status.value === 'approval' ? 10000 : 3000)
  } catch { if (alive && current === sequence) error.value = true }
}
async function act(kind) {
  if (pending.value) return
  const id = props.taskId, token = state.value.approval_token
  pending.value = true
  try { if (kind === 'approve') { if (!token) throw new Error(); await aiChatApi.approveTask(id, token) } else await aiChatApi.cancelTask(id); if (alive && id === props.taskId) await refresh() }
  catch { if (alive) error.value = true }
  finally { pending.value = false }
}
watch(() => props.taskId, () => { task.value = null; expanded.value = false; void refresh() }, { immediate: true })
onDeactivated(() => { alive = false; sequence++; clearTimeout(timer) })
onActivated(() => { if (!alive) { alive = true; void refresh() } })
onBeforeUnmount(() => { alive = false; sequence++; clearTimeout(timer) })
</script>
<style scoped>
.task-card{margin-top:12px;border-top:1px solid var(--border);padding-top:8px;font-size:12px;line-height:1.6;color:var(--text-2)}.task-card header{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.task-card button{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:4px 8px;border:0;border-radius:6px;background:var(--surface-raised);color:var(--text)}.task-card p{margin:8px 0}.proposal{border-top:1px solid var(--border);padding-top:10px}.proposal code{overflow-wrap:anywhere}.proposal>div{margin-top:6px}.task-card ol{padding-left:20px}
</style>
