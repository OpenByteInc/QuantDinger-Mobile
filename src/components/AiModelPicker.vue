<template>
  <button ref="trigger" type="button" class="model-trigger" :disabled="disabled || loading" :aria-label="$t('ai_parity.model')" :aria-expanded="open" aria-haspopup="dialog" @click="open = true"><AiModelLogo :model="modelValue" /><span class="model-trigger-label">{{ name(modelValue) || $t('ai_parity.systemModel') }}</span><van-icon name="arrow-down" /></button>
  <van-popup v-model:show="open" position="bottom" round teleport="body" class="model-sheet" @closed="restoreFocus">
    <header><strong>{{ $t('ai_parity.model') }}</strong><button type="button" :aria-label="$t('ai_parity.close')" @click="open = false"><van-icon name="cross" /></button></header>
    <van-search v-model="search" :placeholder="$t('ai_parity.modelSearch')" />
    <button v-if="error" type="button" @click="load">{{ $t('ai_parity.retry') }}</button>
    <div class="model-list">
      <section v-for="item in filtered" :key="item.id">
        <div class="model-row">
          <button type="button" class="model-select" :aria-pressed="item.id === modelValue" @click="select(item.id)">
            <AiModelLogo :model="item.id" />
            <span class="model-name">{{ name(item.id) }}</span>
            <van-icon v-if="item.id === modelValue" class="model-check" name="success" />
          </button>
          <button type="button" class="model-details" :aria-expanded="detail === item.id" @click="detail = detail === item.id ? '' : item.id">{{ $t('ai_parity.details') }}</button>
        </div>
        <div v-if="detail === item.id" class="model-rates"><small>{{ $t('ai_parity.rates') }}</small><div v-for="key in buckets" :key="key"><span>{{ $t('ai_parity.' + key) }}</span><strong>{{ item.rates?.[key] ?? '—' }}</strong></div></div>
      </section>
    </div>
    <section v-if="capability" class="reasoning">
      <strong>{{ $t(capability.mode === 'toggle' ? 'ai_parity.thinkingMode' : 'ai_parity.thinking') }}</strong>
      <p>{{ $t('ai_parity.thinkingHint') }}</p>
      <div class="reasoning-options"><button v-for="option in ['', ...capability.options]" :key="option" type="button" :aria-pressed="reasoning === option" @click="selectReasoning(option)">{{ $te('ai_parity.' + (option || 'default')) ? $t('ai_parity.' + (option || 'default')) : option }}</button></div>
    </section>
  </van-popup>
</template>
<script setup>
import { computed, onActivated, onDeactivated, ref, watch } from 'vue'
import { aiChatApi, authApi } from '@/api'
import { useUserStore } from '@/stores'
import { modelCatalogVersion, modelPreferenceVersion, rememberAiModel, resolveAiModel } from '@/utils/aiModelPreference.mjs'
import AiModelLogo from './AiModelLogo.vue'
const props = defineProps({ modelValue: { type: String, default: '' }, reasoning: { type: String, default: '' }, disabled: Boolean })
const emit = defineEmits(['update:modelValue', 'update:reasoning'])
const user = useUserStore()
const userId = computed(() => user.userInfo?.id)
const models = ref([]), open = ref(false), loading = ref(false), error = ref(false), search = ref(''), detail = ref('')
const trigger = ref(null)
const buckets = ['input', 'output', 'cache_read', 'cache_write']
const name = id => String(id || '').split('/').pop().replace(/-/g, ' ')
const filtered = computed(() => models.value.filter(item => (item.id + ' ' + name(item.id)).toLowerCase().includes(search.value.toLowerCase())))
const capability = computed(() => {
  const value = models.value.find(item => item.id === props.modelValue)?.reasoning
  return Array.isArray(value?.options) && value.options.length ? value : null
})
function select(id) {
  if (props.disabled || !models.value.some(item => item.id === id)) return
  rememberAiModel(userId.value, id)
  if (id !== props.modelValue) {
    emit('update:modelValue', id)
    emit('update:reasoning', '')
  }
  open.value = false
}
function selectReasoning(option) {
  if (props.disabled || !capability.value || (option !== '' && !capability.value.options.includes(option))) return
  emit('update:reasoning', option)
  open.value = false
}
function restoreFocus() {
  if (trigger.value?.offsetParent && !props.disabled) trigger.value.focus({ preventScroll: true })
}
watch(open, value => { if (value) { search.value = ''; detail.value = '' } })
function restoreModel() {
  if (props.disabled || !models.value.length) return
  const id = resolveAiModel(userId.value, models.value, props.modelValue)
  if (id && id !== props.modelValue) {
    emit('update:modelValue', id)
    emit('update:reasoning', '')
  }
}
watch(() => props.disabled, value => {
  if (value) open.value = false
  else restoreModel()
})
watch(modelPreferenceVersion, restoreModel)
watch(modelCatalogVersion, () => {
  if (user.token) return load()
})
onActivated(restoreModel)
onDeactivated(() => { open.value = false })
let sequence = 0
async function load() {
  const request = ++sequence
  const token = user.token
  loading.value = true; error.value = false
  try {
    const [res, info] = await Promise.all([
      aiChatApi.getModels(),
      userId.value ? null : authApi.getInfo().catch(() => null)
    ])
    if (request !== sequence || token !== user.token) return
    if (!userId.value && info?.data?.id) user.setUserInfo(info.data)
    models.value = res.data?.models || []
    const id = resolveAiModel(userId.value, models.value, props.modelValue, res.data?.default_model)
    if (id !== props.modelValue) {
      emit('update:modelValue', id)
      emit('update:reasoning', '')
    }
  } catch {
    if (request === sequence) error.value = true
  } finally {
    if (request === sequence) loading.value = false
  }
}
watch(() => user.token, (token, previous) => {
  if (previous) {
    open.value = false
    models.value = []
    emit('update:modelValue', '')
    emit('update:reasoning', '')
  }
  if (token) return load()
}, { immediate: true })
</script>
<style scoped>
.model-trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  max-width: 100%;
  padding: 0 4px;
  background: none;
  color: var(--text);
  border: 0;
  font-size: 12px;
}
.model-trigger-label { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.model-sheet {
  display: flex;
  flex-direction: column;
  max-height: 80dvh;
  padding: 16px 16px calc(20px + env(safe-area-inset-bottom));
  background: var(--bg-elevated);
  color: var(--text);
}
header, .model-row, .model-rates > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
header button, .model-row button, .reasoning button {
  border: 0;
  background: none;
  color: inherit;
  min-height: 44px;
}
header { flex-shrink: 0; font-size: 16px; }
header button { width: 44px; }
.model-sheet :deep(.van-search) { flex-shrink: 0; padding: 12px 0; }
.model-list { min-height: 0; max-height: 48dvh; overflow: auto; }
.model-row { border-radius: 10px; }
.model-row:has(.model-select[aria-pressed='true']) { background: var(--accent-softer); }
.model-row .model-select {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) 20px;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
  min-height: 52px;
  padding: 8px 0 8px 12px;
  text-align: left;
  font-size: 14px;
}
.model-select > .model-logo { width: 24px; height: 24px; }
.model-name { min-width: 0; overflow-wrap: anywhere; }
.model-check { color: var(--accent); font-size: 18px; }
.model-row .model-details { flex: 0 0 auto; padding: 0 12px; color: var(--text-2); font-size: 12px; }
.model-sheet button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 8px; }
.model-rates { margin: 4px 0 8px; padding: 8px 12px; border-radius: 8px; background: var(--surface-raised); font-size: 12px; line-height: 2; }
.reasoning { flex-shrink: 0; margin-top: 12px; padding-top: 14px; border-top: 1px solid var(--border); font-size: 12px; }
.reasoning > strong { font-size: 13px; font-weight: 500; }
.reasoning p { margin: 5px 0 10px; color: var(--text-2); line-height: 1.5; }
.reasoning-options { display: flex; flex-wrap: wrap; gap: 6px; }
.reasoning-options button { min-width: 56px; padding: 0 12px; border: 1px solid var(--border); border-radius: 8px; color: var(--text-2); font-size: 12px; }
.reasoning-options button[aria-pressed=true] { background: var(--accent-soft); border-color: transparent; color: var(--accent-ink); }
</style>
