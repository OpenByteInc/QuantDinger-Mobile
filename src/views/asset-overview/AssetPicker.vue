<template>
  <div class="asset-picker" :class="variant">
    <button ref="trigger" type="button" class="trigger" :disabled="disabled"
      :aria-label="[label, selected?.label, selected?.count, scope].filter(v => v != null && v !== '').join(' · ')"
      aria-haspopup="dialog" :aria-expanded="open" @click="open = true" @keydown.down.prevent="open = true">
      <span v-if="variant === 'scope'" class="dot" :class="{ paper: modelValue }" aria-hidden="true" />
      <ExchangeLogo v-if="selected?.exchange" :exchange="selected.exchange" :size="19" aria-hidden="true" />
      <span class="caption">{{ caption }}</span>
      <span v-if="selected?.count != null" class="count">{{ selected.count }}</span>
      <van-icon v-if="!disabled" :name="open ? 'arrow-up' : 'arrow-down'" aria-hidden="true" />
    </button>

    <van-popup v-model:show="open" position="bottom" round teleport="body" class="picker-sheet"
      :aria-label="label" aria-modal="true" @opened="focusCurrent" @closed="restoreFocus"
      @keydown.esc.stop.prevent="open = false">
      <header>
        <strong>{{ label }}</strong>
        <span v-if="scope" class="scope-label">{{ scope }}</span>
        <button type="button" :aria-label="$t('assetHome.close')" @click="open = false"><van-icon name="cross" /></button>
      </header>
      <div ref="list" class="options" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)">
        <button v-for="option in options" :key="option.value" type="button"
          :aria-pressed="option.value === modelValue" @click="select(option.value)">
          <span v-if="variant === 'scope'" class="dot" :class="{ paper: option.value }" aria-hidden="true" />
          <ExchangeLogo v-if="option.exchange" :exchange="option.exchange" :size="28" aria-hidden="true" />
          <van-icon v-else-if="option.icon" class="symbol" :name="option.icon" aria-hidden="true" />
          <span class="name">{{ option.label }}</span>
          <span v-if="option.count != null" class="count">{{ option.count }}</span>
          <van-icon v-if="option.value === modelValue" name="success" aria-hidden="true" />
        </button>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { computed, onDeactivated, ref, watch } from 'vue'
import ExchangeLogo from '@/components/ExchangeLogo.vue'

const props = defineProps({
  modelValue: { type: [String, Number, Boolean], required: true },
  label: { type: String, required: true },
  options: { type: Array, required: true },
  scope: String,
  variant: String,
  disabled: Boolean
})
const emit = defineEmits(['update:modelValue'])
const open = ref(false)
const trigger = ref(null)
const list = ref(null)
const selected = computed(() => props.options.find(option => option.value === props.modelValue))
const caption = computed(() => {
  const option = selected.value
  if (!option) return props.label
  return option.exchange && option.label.length > 14 ? option.label.split(' · ').at(-1) : option.label
})

watch(() => props.disabled, disabled => { if (disabled) open.value = false })
onDeactivated(() => { open.value = false })

function select (value) {
  if (!props.disabled && value !== props.modelValue) emit('update:modelValue', value)
  open.value = false
}
function focusCurrent () {
  const option = list.value?.querySelector('[aria-pressed="true"]') || list.value?.firstElementChild
  option?.focus({ preventScroll: true })
  option?.scrollIntoView({ block: 'nearest' })
}
function move (step) {
  const items = Array.from(list.value.children)
  const next = (items.indexOf(document.activeElement) + step + items.length) % items.length
  items[next]?.focus()
}
function restoreFocus () {
  trigger.value?.focus({ preventScroll: true })
}
</script>

<style scoped>
.asset-picker { min-width: 0; }
.trigger, .picker-sheet button {
  display: flex; align-items: center; width: 100%; min-width: 0; box-sizing: border-box;
  border: 0; background: transparent; color: var(--v2-text); font: inherit; text-align: start; cursor: pointer;
}
.trigger {
  gap: 6px; min-height: 40px; padding: 0 12px; border-radius: var(--control-radius);
  background: var(--v2-surface-2); font-size: 13px;
}
.trigger .caption { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.trigger .van-icon { flex: none; font-size: 12px; color: var(--v2-muted); }
.trigger:disabled { opacity: 1; cursor: default; -webkit-text-fill-color: currentColor; }
.trigger:focus-visible, .picker-sheet button:focus-visible { outline: 2px solid var(--v2-brand-strong); outline-offset: -2px; }
.currency .trigger { padding: 0; background: none; color: inherit; font-size: 14px; gap: 4px; }
.scope .trigger { max-width: 30vw; min-height: 36px; padding: 0 9px; font-weight: 600; border-radius: 10px; }
.dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--v2-brand); }
.dot.paper { background: var(--v2-orange); }
.count { font-size: 12px; color: var(--v2-muted); font-variant-numeric: tabular-nums; }
.picker-sheet {
  display: flex; flex-direction: column; box-sizing: border-box; max-height: 78vh; max-height: 78dvh;
  padding-bottom: var(--safe-area-bottom); background: var(--v2-surface); color: var(--v2-text);
}
.picker-sheet header {
  flex: none; display: flex; align-items: center; gap: 10px; min-height: 56px;
  padding: 0 10px 0 20px; border-bottom: 1px solid var(--v2-line); font-size: 16px;
}
.scope-label { padding: 3px 8px; border-radius: 6px; font-size: 12px; background: var(--v2-surface-2); color: var(--v2-muted); }
.picker-sheet header button {
  width: 44px; height: 44px; justify-content: center; margin-inline-start: auto;
  border-radius: 50%; color: var(--v2-muted); font-size: 18px;
}
.options { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 8px 12px 14px; }
.options button { min-height: 50px; padding: 10px; gap: 12px; border-radius: 10px; font-size: 15px; line-height: 1.4; }
.options .symbol { flex: none; width: 28px; text-align: center; font-size: 20px; }
.options .name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.options button[aria-pressed=true] { background: var(--accent-soft); color: var(--v2-brand-strong); font-weight: 600; }
.options .van-icon-success { flex: none; font-size: 18px; font-weight: 700; }
@media (hover: hover) {
  .options button[aria-pressed=false]:hover { background: var(--v2-surface-2); }
}
@media (max-width: 370px) {
  .scope .trigger { padding-inline: 6px; font-size: 12px; gap: 4px; }
}
</style>
