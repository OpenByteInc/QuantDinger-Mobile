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
  background: var(--v2-bg);
  --bg: var(--v2-bg);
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
html[data-accent='silver'] .research-shell {
  --research-panel: var(--v2-surface-2);
  --research-title: var(--v2-text);
  --research-subtitle: var(--v2-muted);
  --research-send: var(--action-color);
  --research-on-send: var(--text-on-action);
  --research-input: var(--v2-surface);
  --research-input-text: var(--v2-text);
  --research-icon: var(--v2-muted);
}
html[data-accent='silver'] .research-shell :deep(.research-analyst) { filter: saturate(.16); }
.research-shell :deep(.landing) {
  --research-header: var(--research-panel, #1856c8);
  margin-inline:calc(-1 * var(--page-gutter));
  width:calc(100% + 2 * var(--page-gutter));
}
.research-shell :deep(.landing .workspace-header) {
  background:var(--research-header);
  color:var(--research-title, #fff);
  padding-inline:var(--page-gutter);
  margin-top:calc(-1 * var(--safe-area-top));
  padding-top:var(--safe-area-top);
}
.research-shell :deep(.landing .workspace-header-action) { color:var(--research-title, #fff); }
.research-shell :deep(.copilot-body.empty) {
  container: research-landing / size;
  overflow: hidden;
}
.research-shell :deep(.research-intro) { flex:none; }
.research-shell :deep(.welcome-card) { position:relative; border:none; border-radius:0; padding:0 var(--page-gutter); margin:0; background:var(--research-header); box-shadow:none; }
.research-shell :deep(.welcome-intro) { display:flex; align-items:center; min-height:152px; padding:14px 0 18px; margin:0; }
.research-shell :deep(.research-analyst) { position:absolute; bottom:0; right:2%; width:43%; height:100%; object-fit:contain; object-position:bottom right; }
.research-shell :deep(.welcome-title-row) { width:55%; min-width:0; flex:none; text-align:left; margin:0; }
.research-shell :deep(.welcome-title-row h2) { margin:0; color:var(--research-title, white); font-size:clamp(25px,7.1vw,31px); line-height:1.2; font-weight:740; letter-spacing:-.035em; text-wrap:pretty; }
.research-shell :deep(.welcome-title-row p) { display:block; color:var(--research-subtitle, #e1edff); font-size:13px; margin:10px 0 0; line-height:1.45; }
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
.research-shell :deep(.composer-wrap) { flex:none; }
.research-shell :deep(.copilot-body:not(.empty) .composer-wrap) {
  max-height: min(100%, max(65%, 172px));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 3px;
  margin: 0 -3px -3px;
}
.research-shell :deep(.copilot-body:not(.empty) .ask-card) { margin: 0; padding: 10px 12px; }
.research-shell :deep(.composer-top-row .context-chip) { flex: 0 1 auto; min-width: 0; margin: 0; gap: 4px; padding-inline: 7px; }
.research-shell :deep(.referencing .composer-top-row .context-chip) { flex-shrink: 0; max-width: calc(100% - 64px); }
.research-shell :deep(.copilot-body:not(.empty) .composer-actions) { margin-top: 4px; }
.research-shell :deep(.composer-toggle) {
  position: absolute;
  top: 5px;
  right: 5px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: var(--v2-muted);
  background: transparent;
  font-size: 17px;
}
.research-shell :deep(.reading > .equity-evidence),
.research-shell :deep(.referencing > .equity-evidence),
.research-shell :deep(.reading .composer-actions),
.research-shell :deep(.reading .pending-attachments),
.research-shell :deep(.reading .document-drafts) { display: none; }
.research-shell :deep(.copilot-body .reading .ask-card) {
  padding: 0 48px 0 0;
  border-radius: 16px;
}
.research-shell :deep(.reading .composer-mark) {
  position: absolute; left: 14px; top: 15px;
  display: flex; pointer-events: none; color: var(--v2-muted); font-size: 18px;
}
.research-shell :deep(.reading .composer-toggle) { top: 2px; right: 2px; }
.research-shell :deep(.reading .ask-card textarea) {
  min-width: 0;
  height: 48px;
  padding: 12px 0 12px 42px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.research-shell :deep(.empty .composer-wrap) {
  flex: 0 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding:0 var(--page-gutter) 18px;
  background:var(--research-header);
  border-radius:0 0 24px 24px;
}
.research-shell :deep(.empty .ask-card) { margin:0; padding:10px 13px; border:0; border-radius:16px; box-shadow:none; }
.research-shell :deep(.empty .ask-card .context-chip) { margin-bottom:4px; }
.research-shell :deep(.empty .ask-card textarea) { min-height:42px; line-height:1.4; }
.research-shell :deep(.empty .composer-actions) { margin-top:0; }
.research-shell :deep(.ask-card.compact:not(:focus-within)) {
  position:relative; padding:6px 48px 6px 42px; background:var(--research-input, white); color:var(--research-input-text, #142039);
}
.research-shell :deep(.compact:not(:focus-within) textarea) { height:40px; min-height:40px; padding:9px 0; color:inherit; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.research-shell :deep(.compact:not(:focus-within) textarea::placeholder) { color:var(--research-icon, #616d81); }
.research-shell :deep(.compact:not(:focus-within) .context-chip),
.research-shell :deep(.compact:not(:focus-within) .left-actions > :not(.image)) { display:none; }
.research-shell :deep(.compact:not(:focus-within) .composer-actions),
.research-shell :deep(.compact:not(:focus-within) .left-actions) { display:contents; }
.research-shell :deep(.compact:not(:focus-within) .image) { position:absolute; left:4px; top:6px; width:36px; color:var(--research-icon, #33405b); font-size:20px; }
.research-shell :deep(.compact:not(:focus-within) .send-action) { position:absolute; right:6px; top:6px; color:var(--research-on-send, white); background:var(--research-send, #246af0); }
.research-shell :deep(.research-shortcuts) {
  flex: 1 1 0;
  min-height: min(88px, 25%);
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 16px var(--page-gutter) 20px;
}
.research-shell :deep(.research-shortcuts h2) { margin:0; font-size:19px; font-weight:700; }
.research-shell :deep(.research-target), .research-shell :deep(.sample-question) { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.research-shell :deep(.research-target button), .research-shell :deep(.sample-question) { padding:0; border:0; min-height:44px; text-align:left; color:var(--v2-brand-strong); font:inherit; background:none; }
.research-shell :deep(.sample-question) { width:100%; border-bottom:1px solid var(--v2-line); color:var(--v2-text); font-size:14px; }
.research-shell :deep(.starter-grid) { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin:10px 0 22px; }
.research-shell :deep(.starter-grid button) { display:flex; align-items:flex-start; flex-direction:column; gap:5px; border-radius:15px; border:1px solid var(--panel-line); background:var(--v2-surface); color:var(--v2-text); text-align:left; padding:13px; font-size:15px; overflow-wrap:anywhere; }
.research-shell :deep(.starter-grid .van-icon) { font-size:21px; color:var(--v2-brand-strong); margin-bottom:5px; }
.research-shell :deep(.starter-grid small) { font-size:12px; color:var(--v2-muted); line-height:1.45; }

.research-shell :deep(.research-hint) { margin: 0 0 8px; color: var(--v2-muted); font-size: 12px; line-height: 1.6; }
.research-shell :deep(.bubble:not(.report-bubble)),
.research-shell :deep(.analysis-report-card) { border: 1px solid var(--v2-line); border-radius: 12px; background: var(--v2-surface); box-shadow: none; }
.research-shell :deep(.report-row .message-avatar) { display: none; }
.research-shell :deep(.report-row .bubble-wrap) { max-width: 100%; }
.research-shell :deep(.report-row .report-bubble) { padding: 0; }
.research-shell :deep(.report-row:last-child) { margin-bottom: 0; }
.research-shell :deep(.report-row .message-footer:empty) { display: none; }
.research-shell :deep(.message-row.user .bubble) { background: var(--accent-softer); color: var(--v2-text); box-shadow: none; }
.research-shell :deep(.message-row.user .markdown-body) { color: inherit; }
@media (max-width: 360px) {
  .research-shell :deep(.referencing .context-chip .van-icon-chart-trending-o) { display: none; }
  .research-shell :deep(.referencing .report-reference-chip) { padding-left: 4px; gap: 2px; }
  .research-shell :deep(.ask-card) { padding: 10px; }
  .research-shell :deep(.left-actions) { gap: 2px; }
  .research-shell :deep(.icon-action), .research-shell :deep(.memory-action) { width: 30px; }
  .research-shell :deep(.icon-action.report-direct) { width: auto; max-width: 62px; padding: 0 3px; }
  .research-shell :deep(.model-trigger) { font-size: 11px; gap: 3px; }

}
@container research-landing (max-height: 400px) {
  .research-shell :deep(.research-intro) { display: none; }
}
@media (min-width: 720px) { .research-shell { border-inline: 1px solid var(--v2-line); } }
</style>
