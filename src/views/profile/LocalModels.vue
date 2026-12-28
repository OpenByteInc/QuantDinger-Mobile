<template>
  <div class="page account-page local-models">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="copy('localProvider')" left-arrow @click-left="router.back()" />
    <main>
      <van-loading v-if="busy === 'load'" class="loading" />
      <template v-if="catalog">
        <section class="v2-card">
          <div class="heading"><van-icon name="cluster-o" /><h2>{{ copy('server') }}</h2></div>
          <p>{{ copy('serverHint') }}</p>
          <label>
            <span>{{ copy('address') }}</span>
            <select v-model="url" dir="ltr" :disabled="!!busy" @change="reset">
              <option v-for="address in preset.base_urls" :key="address" :value="address">{{ address }}</option>
            </select>
          </label>
          <button v-if="url !== preset.base_url" class="link" type="button" :disabled="!!busy" @click="url = preset.base_url; reset()">{{ copy('localReset') }}</button>
          <van-button block plain type="primary" :loading="busy === 'discover'" :disabled="!!busy" @click="discover">
            {{ copy('connect') }}
          </van-button>
        </section>
        <section v-if="items" class="v2-card" aria-live="polite">
          <div class="heading"><h2>{{ copy('models') }}</h2><span>{{ items.length }}</span></div>
          <p v-if="missing" role="alert">{{ t('local_models.localMissing', { model: missing }) }}</p>
          <p v-if="!items.length">{{ copy('localEmpty') }}</p>
          <template v-else>
            <p v-if="truncated">{{ copy('truncated') }}</p>
            <label v-for="item in items" :key="item.id" class="row">
              <input type="radio" name="model" :value="item.id" :checked="model?.id === item.id" :disabled="!!busy" @change="choose(item)">
              <bdi>{{ item.id }}</bdi>
              <van-icon v-if="active?.base_url === url && active.default_model === item.id" name="success" :aria-label="copy('active')" />
            </label>
          </template>
        </section>
        <section v-if="model" class="v2-card">
          <h2>{{ copy('review') }}</h2>
          <p>{{ copy('localHint') }}</p>
          <div class="limits">
            <label v-for="key in ['max_input', 'max_output']" :key="key">
              <span>{{ copy(key) }}</span>
              <input v-model.number="model[key]" type="number" inputmode="numeric" min="1" max="2000000" :disabled="!!busy">
            </label>
          </div>
          <p v-if="!validLimits" role="alert">{{ copy('limits') }}</p>
          <p>{{ t('ai_parity.rates') }}</p>
          <dl>
            <div v-for="key in ['input', 'output', 'cache_read', 'cache_write']" :key="key">
              <dt>{{ t('ai_parity.' + key) }}</dt><dd>{{ model.rates[key] ?? '—' }}</dd>
            </div>
          </dl>
          <van-button block type="primary" :disabled="!validLimits || !!busy" :loading="busy === 'save'" @click="save">{{ copy('activate') }}</van-button>
        </section>
      </template>
      <section v-if="error" class="v2-card" role="alert">
        <p>{{ copy(error) }}</p>
        <van-button v-if="error === 'conflict' || !catalog" block plain :disabled="!!busy" @click="load">{{ copy('reload') }}</van-button>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { showConfirmDialog, showSuccessToast } from 'vant'
import { localModelsApi } from '@/api'
import { useUserStore } from '@/stores'
import { activateLocalModel, localModelDraft, localModelError } from '@/utils/localModels.mjs'
import { modelCatalogVersion } from '@/utils/aiModelPreference.mjs'

const router = useRouter()
const user = useUserStore()
const { t } = useI18n()
const copy = key => t('local_models.' + key)
const catalog = ref(null)
const preset = ref(null)
const url = ref('')
const items = ref(null)
const model = ref(null)
const truncated = ref(false)
const busy = ref('')
const error = ref('')
const active = computed(() => catalog.value?.channels.find(c => c.id === catalog.value.selected_channel))
const missing = computed(() => {
  if (!items.value || truncated.value) return ''
  const installed = new Set(items.value.map(item => item.id))
  const channel = catalog.value.channels.find(c => c.base_url === url.value)
  return channel?.models.find(m => m.enabled && !installed.has(m.id))?.id
})
const validLimits = computed(() => ['max_input', 'max_output'].every(key => {
  const n = model.value?.[key]
  return Number.isInteger(n) && n > 0 && n <= 2000000
}))

let sequence = 0
function reset() {
  error.value = ''
  items.value = model.value = null
}
async function run(action, task) {
  if (busy.value) return
  if (user.userInfo?.role && user.userInfo.role !== 'admin') { error.value = 'forbidden'; return }
  const token = ++sequence
  const session = user.sessionRevision
  const current = () => token === sequence && session === user.sessionRevision
  busy.value = action
  error.value = ''
  try {
    await task(current)
  } catch (e) {
    if (current()) error.value = localModelError(e)
  } finally {
    if (current()) busy.value = ''
  }
}
function load() {
  return run('load', async current => {
    reset()
    catalog.value = null
    const [settings, presets] = await Promise.all([localModelsApi.catalog(), localModelsApi.presets()])
    if (!current()) return
    preset.value = presets.data.find(c => c.provider === 'ollama')
    if (!preset.value?.base_urls?.length) { error.value = 'upgrade'; return }
    catalog.value = settings.data
    url.value = active.value?.provider === 'ollama' ? active.value.base_url : preset.value.base_url
  })
}
function choose(item) {
  model.value = localModelDraft(catalog.value, url.value, item)
}
function discover() {
  return run('discover', async current => {
    reset()
    if (catalog.value.channels.some(c => c.base_url === url.value && c.provider !== 'ollama')) {
      error.value = 'duplicate'
      return
    }
    const { data } = await localModelsApi.discover(url.value)
    if (!current()) return
    if (data.draft !== true || !Array.isArray(data.items)) { error.value = 'upgrade'; return }
    items.value = data.items
    truncated.value = data.truncated
    const selected = items.value.find(item => active.value?.base_url === url.value && item.id === active.value.default_model)
    if (selected) choose(selected)
  })
}
function save() {
  if (!validLimits.value) return
  return run('save', async current => {
    try {
      await showConfirmDialog({
        title: copy('activate'),
        message: t('local_models.confirm', { model: model.value.id, url: url.value })
      })
    } catch { return }
    if (!current()) return
    const payload = activateLocalModel(catalog.value, url.value, model.value)
    const result = await localModelsApi.save(payload)
    if (!current()) return
    catalog.value = result.data
    modelCatalogVersion.value++
    showSuccessToast(copy('saved'))
  })
}
onMounted(load)
onBeforeUnmount(() => { sequence++ })
watch(() => user.sessionRevision, () => {
  sequence++
  reset()
  catalog.value = null
  router.replace('/profile')
})
</script>

<style scoped>
.local-models { padding-bottom: calc(28px + var(--safe-area-bottom, 0px)); }
main { display: grid; gap: 14px; margin: 18px var(--page-gutter); grid-template-columns: minmax(0, 1fr); }
section { padding: 16px; min-width: 0; color: var(--v2-text); }
.heading, dl div, .row { display: flex; align-items: center; gap: 10px; }
.heading { font-size: 20px; }
h2 { flex: 1; margin: 0; font-size: 16px; font-weight: 600; }
p, label span, dl, .heading span { font-size: 13px; color: var(--v2-muted); line-height: 1.6; }
p { margin: 10px 0; overflow-wrap: anywhere; }
label span { display: block; margin-bottom: 6px; }
select, input[type=number] { width: 100%; min-width: 0; height: 44px; padding: 0 10px; border-radius: var(--control-radius); background: var(--panel-tint); color: var(--v2-text); border: 1px solid var(--v2-line); font-size: 14px; }
select { text-overflow: ellipsis; }
.link { border: none; padding: 0; background: none; min-height: 44px; color: var(--accent-ink); }
.van-button { margin-top: 14px; }
.limits { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 12px; }
.row { min-height: 48px; padding: 10px 0; border-top: 1px solid var(--v2-line); font-size: 14px; }
.heading + .row { margin-top: 12px; }
.row bdi { flex: 1; overflow-wrap: anywhere; }
.row input { width: 18px; height: 18px; accent-color: var(--accent-ink); }
dl { margin: 0; }
dl div { justify-content: space-between; padding: 4px 0; }
dd { margin: 0; color: var(--v2-text); overflow-wrap: anywhere; }
.loading { text-align: center; }
</style>
