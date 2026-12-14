<template><div class="research-shell" :style="viewportHeight ? { height: 'calc(' + viewportHeight + 'px - var(--shell-tabbar-height, 0px))' } : undefined"><AiHub /></div></template>
<script setup>
import { ref, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import AiHub from '@/views/ai-hub/index.vue'
defineOptions({ name: 'AiResearchV2' })

const viewportHeight = ref(null)
const syncViewport = () => {
  const viewport = window.visualViewport
  viewportHeight.value = viewport && viewport.scale === 1 ? Math.round(viewport.height) : null
}
const watchViewport = () => {
  syncViewport()
  window.visualViewport?.addEventListener('resize', syncViewport)
}
const unwatchViewport = () => window.visualViewport?.removeEventListener('resize', syncViewport)
onMounted(watchViewport)
onActivated(watchViewport)
onDeactivated(unwatchViewport)
onBeforeUnmount(unwatchViewport)
</script>

<style scoped>
.research-shell {
  width: 100%;
  height: 100%;
  min-height: 0;
  max-width: 520px;
  margin: 0 auto;
  padding: var(--safe-area-top, 0px) var(--page-gutter) 12px;
  font-family: var(--font-sans);
  color: var(--v2-text);
  background: var(--v2-surface);
  --bg: var(--v2-surface);
  --bg-elevated: var(--v2-surface);
  --surface-raised: var(--v2-surface-2);
  --border: var(--v2-line);
  --border-strong: var(--v2-line);
  --text: var(--v2-text);
  --text-2: var(--v2-muted);
  --text-3: var(--v2-soft);
  --accent: var(--v2-brand);
  --accent-gold: var(--v2-brand);
  --accent-soft: color-mix(in srgb, var(--v2-brand) 12%, var(--v2-surface));
  --accent-softer: color-mix(in srgb, var(--v2-brand) 6%, var(--v2-surface));
  --text-on-accent: var(--v2-on-brand);
}
.research-shell :deep(.ai-copilot-page) { height: 100%; min-height: 0; padding: 0; background: transparent; }
.research-shell :deep(button:focus-visible) { outline: 2px solid var(--v2-brand); outline-offset: 2px; }
.research-shell :deep(.research-intro) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: clamp(20px, 5vh, 40px) 4px 24px;
  scrollbar-width: thin;
}
.research-shell :deep(.welcome-card) {
  flex-shrink: 0;
  height: auto;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}
.research-shell :deep(.welcome-intro) {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  gap: 12px;
  min-height: 0;
  margin: 0;
}
.research-shell :deep(.welcome-intro .quant-cat) { width: 48px; flex: 0 0 48px; }
.research-shell :deep(.quant-cat .cat-art) { filter: var(--research-mark-filter, none); }
.research-shell :deep(.cat-blink::before),
.research-shell :deep(.cat-blink::after) { background: var(--v2-text); }
.research-shell :deep(.welcome-title-row) { min-width: 0; gap: 8px; margin: 0; }
.research-shell :deep(.welcome-title-row h2) {
  margin: 0;
  font-family: var(--font-sans);
  color: var(--v2-text);
  font-size: 22px;
  line-height: 1.4;
  font-weight: 600;
  letter-spacing: normal;
}
.research-shell :deep(.welcome-title-row p) {
  display: block;
  margin: 0;
  color: var(--v2-muted);
  font-size: 13px;
  line-height: 1.6;
}
.research-shell :deep(.ask-card) {
  padding: 12px;
  margin-top: 12px;
  border: 1px solid var(--v2-line);
  border-radius: var(--panel-radius);
  background: var(--v2-surface);
  box-shadow: var(--panel-shadow);
}
.research-shell :deep(.ask-card:focus-within) { border-color: var(--v2-brand); box-shadow: 0 0 0 3px var(--accent-soft); }
.research-shell :deep(.ask-card .context-chip) {
  display: inline-flex;
  justify-content: flex-start;
  width: auto;
  max-width: 100%;
  min-height: 34px;
  height: auto;
  gap: 7px;
  margin: 0 0 10px;
  padding: 7px 9px;
  border: 1px solid var(--v2-line);
  border-radius: 8px;
  background: var(--v2-surface-2);
  box-shadow: none;
}
.research-shell :deep(.context-chip strong) { font-size: 12px; font-weight: 500; }
.research-shell :deep(.context-chip .van-icon) { color: var(--v2-muted); font-size: 14px; }
.research-shell :deep(.ask-card textarea) { display: block; min-height: 48px; padding: 0 2px; font-size: 16px; line-height: 1.5; }
.research-shell :deep(.ask-card textarea:focus-visible) { outline: none; }
.research-shell :deep(.empty .ask-card textarea) { min-height: 56px; }
.research-shell :deep(.composer-actions) { gap: 6px; margin-top: 10px; }
.research-shell :deep(.left-actions) { flex: 1; min-width: 0; gap: 4px; }
.research-shell :deep(.icon-action),
.research-shell :deep(.memory-action) {
  flex: 0 0 auto;
  width: 30px;
  height: 40px;
  min-height: 40px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  box-shadow: none;
  color: var(--v2-muted);
  font-size: 18px;
  font-weight: 400;
}
.research-shell :deep(.icon-action.report-direct) {
  width: auto;
  max-width: 94px;
  gap: 4px;
  padding: 0 5px;
  font-size: 11px;
}
.research-shell :deep(.report-direct span) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.research-shell :deep(.report-direct .van-icon) { font-size: 14px; }
.research-shell :deep(.memory-action em) { position: absolute; top: 6px; right: 3px; }
.research-shell :deep(.model-trigger) { min-width: 0; max-width: 156px; padding: 0 2px; gap: 5px; font-size: 12px; }
.research-shell :deep(.model-trigger .model-logo) { flex-shrink: 0; }
.research-shell :deep(.composer-actions .send-action) {
  flex: 0 0 40px;
  display: grid;
  place-items: center;
  width: 40px;
  min-width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  color: var(--v2-on-brand);
  background: var(--v2-brand);
  box-shadow: none;
}
.research-shell :deep(.send-action .van-icon) { font-size: 22px; line-height: 1; }
.research-shell :deep(.send-action:disabled) { opacity: 1; color: var(--v2-soft); border-color: var(--v2-line); background: var(--v2-surface-2); }
.research-shell :deep(.research-shortcuts) { margin: 24px 0 0; }
.research-shell :deep(.starter-grid) { display: flex; flex-direction: column; gap: 0; margin: 0; padding-inline: 14px; border: 1px solid var(--panel-line); background: var(--v2-surface); border-radius: var(--panel-radius); }
.research-shell :deep(.starter-grid button) {
  justify-content: flex-start;
  min-height: 56px;
  gap: 12px;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--v2-line);
  border-radius: 0;
  color: var(--v2-text);
  background: transparent;
  box-shadow: none;
  font-size: var(--type-body);
  font-weight: var(--weight-regular);
  line-height: var(--leading-body);
}
.research-shell :deep(.starter-grid button:last-child) { border-bottom: none; }
.research-shell :deep(.starter-grid button > span) { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.research-shell :deep(.starter-grid .van-icon:first-child) {
  display: grid; place-items: center; flex: 0 0 28px; height: 28px; font-size: 17px;
  color: white; background: var(--glyph-blue); border-radius: 7px;
}
.research-shell :deep(.starter-grid button:nth-child(2) .van-icon:first-child) { background: var(--glyph-violet); }
.research-shell :deep(.starter-grid button:nth-child(3) .van-icon:first-child) { background: var(--glyph-aqua); }
.research-shell :deep(.starter-grid .van-icon:last-child) { flex-basis: 16px; font-size: 14px; color: var(--v2-soft); }
.research-shell :deep(.research-hint) { margin: 0 0 8px; color: var(--v2-muted); font-size: 12px; line-height: 1.6; }
.research-shell :deep(.bubble),
.research-shell :deep(.analysis-report-card) { border: 1px solid var(--v2-line); border-radius: 12px; background: var(--v2-surface); box-shadow: none; }
.research-shell :deep(.message-row.user .bubble) { background: var(--accent-softer); color: var(--v2-text); box-shadow: none; }
.research-shell :deep(.message-row.user .markdown-body) { color: inherit; }
@media (max-width: 360px) {

  .research-shell :deep(.welcome-intro) { gap: 10px; }
  .research-shell :deep(.welcome-intro .quant-cat) { width: 44px; flex-basis: 44px; }
  .research-shell :deep(.welcome-title-row h2) { font-size: 20px; }
  .research-shell :deep(.welcome-title-row p) { font-size: 12px; }
  .research-shell :deep(.ask-card) { padding: 10px; }
  .research-shell :deep(.left-actions) { gap: 2px; }
  .research-shell :deep(.icon-action), .research-shell :deep(.memory-action) { width: 30px; }
  .research-shell :deep(.icon-action.report-direct) { width: auto; max-width: 62px; padding: 0 3px; }
  .research-shell :deep(.model-trigger) { font-size: 11px; gap: 3px; }
  .research-shell :deep(.research-intro) { padding-top: 32px; }
}
@media (max-height: 600px) {
  .research-shell :deep(.research-intro) { padding-top: 24px; }
  .research-shell :deep(.research-shortcuts) { margin-top: 24px; }
}
@media (min-width: 720px) { .research-shell { border-inline: 1px solid var(--v2-line); } }
</style>

<style>
html[data-theme='dark'] .research-shell { --research-mark-filter: brightness(0) invert(1); }
</style>
