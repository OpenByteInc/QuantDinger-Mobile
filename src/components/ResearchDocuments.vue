<template>
  <div class="document-drafts">
    <div v-for="item in items" :key="item.id" class="document-chip"><button type="button" :disabled="!item.document" @click="activeId = item.id"><van-icon name="description" /><span>{{ item.name }}</span><small>{{ item.status === 'loading' ? $t('ai_parity.reading') : item.document?.format || '!' }}</small></button><button type="button" :aria-label="$t('ai_parity.remove') + ' ' + item.name" @click="remove(item)"><van-icon name="cross" /></button></div>
    <p v-if="error" role="alert" class="document-error">{{ error }}</p>
  </div>
  <van-popup v-model:show="open" position="bottom" round teleport="body" class="document-sheet">
    <template v-if="active">
      <header><strong>{{ active.name }}</strong><button type="button" :aria-label="$t('ai_parity.close')" @click="activeId = null"><van-icon name="cross" /></button></header>
      <p>{{ $t('ai_parity.localNote') }}</p>
      <strong>{{ $t('ai_parity.selected', { selected: active.document.selectedIds.length, total: active.document.chunks.length }) }}</strong>
      <div class="document-chunks"><section v-for="chunk in visibleChunks" :key="chunk.id"><label><input type="checkbox" :checked="active.document.selectedIds.includes(chunk.id)" @change="toggle(chunk.id, $event.target.checked)"><span>{{ label(chunk) }}</span><small>{{ chunk.text.length.toLocaleString() }}</small></label><details><summary>{{ $t('ai_parity.preview') }}</summary><pre>{{ chunk.text }}</pre></details></section></div>
      <AppPagination v-if="active.document.chunks.length > 10" v-model="page" :total-items="active.document.chunks.length" :items-per-page="10" mode="simple" />
    </template>
  </van-popup>
</template>
<script setup>
import AppPagination from '@/components/AppPagination.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { readLocalDocument } from '@/utils/documents/localDocuments'
import { DOCUMENT_LIMITS, documentPayloads, finishDocument, textChunks } from '@/utils/documents/documentChunks.mjs'
const props = defineProps({ items: { type: Array, default: () => [] } })
const emit = defineEmits(['update:items'])
const { t } = useI18n()
const activeId = ref(null), page = ref(1), error = ref('')
const controllers = new Map()
let sequence = 0, generation = 0
const active = computed(() => props.items.find(item => item.id === activeId.value && item.document))
const open = computed({ get: () => Boolean(active.value), set: value => { if (!value) activeId.value = null } })
const visibleChunks = computed(() => active.value?.document.chunks.slice((page.value - 1) * 10, page.value * 10) || [])
watch(activeId, () => { page.value = 1 })
watch(() => props.items, items => { for (const [id, controller] of controllers) if (!items.some(item => item.id === id)) controller.abort() })
onBeforeUnmount(() => { generation++; for (const controller of controllers.values()) controller.abort() })
function remove(item) { controllers.get(item.id)?.abort(); emit('update:items', props.items.filter(value => value.id !== item.id)) }
function label(chunk) {
  if (chunk.kind === 'page') return t('ai_parity.page', { n: chunk.page }) + ' · ' + t('ai_parity.part', { n: chunk.part })
  if (chunk.kind === 'paragraph') return t('ai_parity.paragraph', { n: chunk.paragraph })
  if (chunk.sheet) return `${chunk.sheet} · ${chunk.startColumn}${chunk.startRow}–${chunk.endColumn}${chunk.endRow}`
  return t('ai_parity.part', { n: chunk.id + 1 })
}
function toggle(id, checked) {
  const document = active.value.document
  const selectedIds = checked ? [...new Set([...document.selectedIds, id])] : document.selectedIds.filter(value => value !== id)
  const next = props.items.map(item => item.id === active.value.id ? { ...item, document: { ...document, selectedIds } } : item)
  const total = documentPayloads(next.filter(item => item.document).map(item => item.document)).reduce((sum, item) => sum + item.text.length, 0)
  if (total > DOCUMENT_LIMITS.messageCharacters) { error.value = t('ai_parity.textLimit'); return }
  error.value = ''; emit('update:items', next)
}
function addText(text) {
  if (props.items.length >= DOCUMENT_LIMITS.files) { error.value = t('ai_parity.fileLimit'); return false }
  try {
    const name = `${t('ai_parity.pasted')} ${++sequence}.txt`
    const document = finishDocument(name, 'txt', textChunks(text, { kind: 'text' }))
    if (text.length <= 16000) document.selectedIds = document.chunks.map(chunk => chunk.id)
    emit('update:items', [...props.items, { id: `doc-${sequence}`, name, status: 'ready', document }]); return true
  } catch { error.value = t('ai_parity.fileError'); return false }
}
async function addFiles(files) {
  const current = generation
  for (const file of files) {
    if (current !== generation) return
    if (props.items.length >= DOCUMENT_LIMITS.files) { error.value = t('ai_parity.fileLimit'); return }
    const id = `doc-${++sequence}`, controller = new AbortController()
    controllers.set(id, controller); error.value = ''
    emit('update:items', [...props.items, { id, name: file.name, status: 'loading' }])
    try {
      const document = await readLocalDocument(file, controller.signal)
      if (current === generation && !controller.signal.aborted) emit('update:items', props.items.map(item => item.id === id ? { ...item, status: 'ready', document } : item))
    } catch { if (!controller.signal.aborted) { error.value = t('ai_parity.fileError'); emit('update:items', props.items.filter(item => item.id !== id)) } }
    finally { controllers.delete(id) }
  }
}
function clear() { generation++; for (const controller of controllers.values()) controller.abort(); emit('update:items', []); error.value = ''; activeId.value = null }
defineExpose({ addText, addFiles, clear })
</script>
<style scoped>
.document-drafts{display:flex;flex-wrap:wrap;gap:6px;max-height:100px;overflow:auto}.document-chip{display:flex;max-width:100%;border:1px solid var(--border);border-radius:8px;background:var(--surface-raised)}.document-chip button{display:flex;gap:6px;align-items:center;min-height:36px;background:none;border:0;color:var(--text);font-size:12px;min-width:0}.document-chip button:first-child span{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.document-chip small{color:var(--text-3)}.document-error{font-size:12px;color:var(--text-2)}.document-sheet{height:85dvh;padding:18px 16px calc(24px + env(safe-area-inset-bottom));background:var(--bg-elevated);color:var(--text);display:flex;flex-direction:column;gap:12px}.document-sheet header{display:flex;align-items:center;justify-content:space-between;gap:12px}.document-sheet header strong{overflow-wrap:anywhere}.document-sheet header button{flex:0 0 44px;height:44px;background:none;border:0;color:inherit}.document-sheet p{font-size:12px;line-height:1.6;color:var(--text-2);margin:0}.document-chunks{overflow:auto;flex:1;min-height:0}.document-chunks section{padding:10px 0;border-bottom:1px solid var(--border)}.document-chunks label{display:flex;gap:10px;min-height:36px;align-items:center;font-size:13px}.document-chunks label span{flex:1;overflow-wrap:anywhere}.document-chunks input{width:20px;height:20px}.document-chunks small{color:var(--text-3)}.document-chunks summary{min-height:32px;font-size:12px;padding-top:8px;color:var(--text-2)}.document-chunks pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 monospace;max-height:250px;overflow:auto;background:var(--surface-raised);padding:12px}
</style>
