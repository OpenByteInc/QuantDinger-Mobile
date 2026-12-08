<template>
  <Pagination
    class="app-pagination"
    :class="{ 'is-loading': disabled }"
    :model-value="modelValue"
    :total-items="totalItems"
    :items-per-page="itemsPerPage"
    :page-count="pageCount"
    :mode="mode"
    :show-page-size="showPageSize"
    :force-ellipses="forceEllipses"
    :aria-label="label || t('pagination.label')"
    :aria-busy="disabled"
    :inert="disabled"
    @update:model-value="emit('update:modelValue', $event)"
    @change="onChange"
  >
    <template #prev-text>
      <Icon name="arrow-left" aria-hidden="true" />
      <span class="pagination-sr-only">{{ t('audit.previousPage') }}</span>
    </template>
    <template #next-text>
      <Icon name="arrow" aria-hidden="true" />
      <span class="pagination-sr-only">{{ t('audit.nextPage') }}</span>
    </template>
    <template #page="page">
      <span aria-hidden="true">{{ String(page.text).includes('...') ? '…' : page.text }}</span>
      <span class="pagination-sr-only">{{ t('pagination.page', { page: page.number }) }}</span>
    </template>
    <template #pageDesc>
      <span class="pagination-count" aria-hidden="true"><strong>{{ modelValue }}</strong><span>/</span><span>{{ totalPages }}</span></span>
      <span class="pagination-sr-only">{{ t('pagination.position', { page: modelValue, total: totalPages }) }}</span>
    </template>
  </Pagination>
</template>

<script setup>
import { computed } from 'vue'
import { Icon, Pagination } from 'vant'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  modelValue: { type: Number, default: 1 },
  totalItems: { type: Number, default: 0 },
  itemsPerPage: { type: Number, default: 10 },
  pageCount: { type: Number, default: 0 },
  mode: { type: String, default: 'multi' },
  showPageSize: { type: Number, default: 3 },
  forceEllipses: { type: Boolean, default: true },
  disabled: Boolean,
  label: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'change'])
const { t } = useI18n()
const totalPages = computed(() => Math.max(1, props.pageCount || Math.ceil(props.totalItems / props.itemsPerPage)))

function onChange(page) {
  if (!props.disabled) emit('change', page)
}
</script>

<style scoped>
.app-pagination {
  margin-top: 12px;
  padding: 4px 0;
  color: var(--v2-muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.app-pagination :deep(.van-pagination__items) { justify-content: center; gap: 4px; }
.app-pagination :deep(.van-pagination__item) {
  flex: 0 0 36px;
  min-width: 0;
  height: 40px;
  margin: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--v2-muted);
  overflow: visible;
}
.app-pagination :deep(.van-pagination__item::after) { display: none; }
.app-pagination :deep(.van-pagination__item button) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: inherit;
  color: inherit;
  background: transparent;
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
.app-pagination :deep(.van-pagination__item--prev),
.app-pagination :deep(.van-pagination__item--next) {
  flex-basis: 40px;
  background: var(--v2-surface-2);
  color: var(--v2-text);
}
.app-pagination :deep(.van-icon) { font-size: 16px; }
.app-pagination :deep(.van-pagination__item--active),
.app-pagination :deep(.van-pagination__item:active) {
  color: var(--accent-ink);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.app-pagination :deep(.van-pagination__item--active) { font-weight: 600; }
.app-pagination :deep(.van-pagination__item--disabled) {
  color: var(--v2-muted);
  background: transparent;
  opacity: .4;
}
.app-pagination :deep(button:disabled) { cursor: default; }
.app-pagination :deep(button:focus-visible) { outline: 2px solid var(--accent-ink); outline-offset: 2px; }
.app-pagination :deep(.van-pagination__page-desc) { flex: 0 1 auto; min-width: 80px; padding: 0 12px; color: var(--v2-muted); }
.pagination-count { display: inline-flex; align-items: baseline; justify-content: center; gap: 9px; }
.pagination-count strong { color: var(--v2-text); font-weight: 600; }
.pagination-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.is-loading { opacity: .55; pointer-events: none; }
@media (hover: hover) {
  .app-pagination :deep(.van-pagination__item:not(.van-pagination__item--disabled):not(.van-pagination__item--active):hover) { color: var(--v2-text); background: var(--v2-surface-2); }
}
</style>
