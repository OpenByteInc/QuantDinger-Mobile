<template>
  <div ref="list" class="account-record-pages">
    <slot :items="items" />
    <template v-if="rows.length > pageSize">
      <AppPagination
        :model-value="page"
        :total-items="rows.length"
        :items-per-page="pageSize"
        :show-page-size="pageCount <= 5 ? pageCount : 3"
        @update:model-value="turnPage"
      />
      <p role="status">{{ t('profile_detail.notificationRange', {
        start: start + 1, end: start + items.length, total: rows.length
      }) }}</p>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppPagination from './AppPagination.vue'

const props = defineProps({
  rows: { type: Array, required: true },
  loading: Boolean
})
const { t } = useI18n()
const list = ref(null)
const pageSize = 10
const current = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(props.rows.length / pageSize)))
const page = computed(() => Math.min(current.value, pageCount.value))
const start = computed(() => (page.value - 1) * pageSize)
const items = computed(() => props.rows.slice(start.value, start.value + pageSize))

watch([page, () => props.loading], () => {
  if (!props.loading) current.value = page.value
})

async function turnPage(value) {
  if (value === page.value) return
  current.value = value
  await nextTick()
  if (list.value?.getBoundingClientRect().top < 0) list.value.scrollIntoView({ block: 'start' })
}
</script>

<style scoped>
.account-record-pages {
  min-width: 0;
  scroll-margin-top: calc(var(--van-nav-bar-height, 46px) + var(--safe-area-top, 0px) + 8px);
}
.account-record-pages :deep(.van-pagination__item) { flex-shrink: 1; }
.account-record-pages > p {
  margin: 4px 0 0;
  text-align: center;
  color: var(--v2-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
</style>
