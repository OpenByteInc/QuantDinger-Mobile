<template>
  <header class="workspace-header">
    <slot name="leading" />
    <h1 class="workspace-header-title"><slot name="title">{{ title }}</slot></h1>
    <div v-if="$slots.actions" class="workspace-header-actions"><slot name="actions" /></div>
  </header>
</template>

<script setup>
defineProps({ title: { type: String, default: '' } })
</script>

<style scoped>
.workspace-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  border-bottom: 1px solid var(--v2-line);
  color: var(--v2-text);
  font-family: var(--font-sans);
}
.workspace-header-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 8px 0;
  font-size: var(--type-nav-title);
  font-weight: var(--weight-semibold);
  line-height: 24px;
  overflow-wrap: anywhere;
}
.workspace-header-actions { display: flex; flex-shrink: 0; align-items: center; gap: 4px; }
.workspace-header :deep(.workspace-header-action) {
  position: relative;
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--v2-muted);
  font-size: 20px;
  cursor: pointer;
}
.workspace-header :deep(.workspace-header-action.primary) { color: var(--v2-brand-strong); }
.workspace-header :deep(.workspace-header-action:active) { background: var(--v2-surface-2); }
.workspace-header :deep(.workspace-header-action:focus-visible) { outline: 2px solid var(--v2-brand); outline-offset: -2px; }
.workspace-header :deep(.workspace-header-action:disabled) { opacity: .45; cursor: default; }
</style>
