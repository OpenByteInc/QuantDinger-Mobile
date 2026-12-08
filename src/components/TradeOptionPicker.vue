<template>
  <div class="trade-option">
    <van-popover v-model:show="open" class="trade-option-popup" :placement="`bottom-${align}`" :show-arrow="false" :offset="[0,6]" :style="{width:menuWidth+'px'}" teleport="body">
      <div :id="menuId" ref="menu" class="trade-option-list" :aria-label="label" @keydown="onMenuKeydown">
        <button v-for="(option,index) in options" :key="option.value" type="button" role="menuitemradio" :aria-checked="option.value===modelValue" :tabindex="option.value===modelValue?0:-1" :data-option-index="index" :class="{selected:option.value===modelValue}" :disabled="disabled" @click="select(option.value)">
          <span>{{ option.label }}</span><van-icon v-if="option.value===modelValue" name="success" aria-hidden="true"/>
        </button>
      </div>
      <template #reference>
        <button ref="trigger" type="button" class="trade-option-trigger" :disabled="disabled" :aria-label="`${label}: ${selectedLabel}`" aria-haspopup="menu" :aria-expanded="open" :aria-controls="menuId" @click.stop="open=!open" @keydown.down.prevent="open=true" @keydown.up.prevent="open=true">
          <span>{{ selectedLabel }}</span><van-icon :name="open?'arrow-up':'arrow-down'" aria-hidden="true"/>
        </button>
      </template>
    </van-popover>
  </div>
</template>

<script setup>
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'

const props=defineProps({modelValue:{type:String,required:true},label:{type:String,required:true},options:{type:Array,required:true},align:{type:String,default:'start'},disabled:Boolean})
const emit=defineEmits(['update:modelValue'])
const open=ref(false),trigger=ref(null),menu=ref(null),menuWidth=ref(160)
const menuId=`trade-options-${getCurrentInstance().uid}`
const selectedLabel=computed(()=>props.options.find(option=>option.value===props.modelValue)?.label||'')

watch(open,async visible=>{
  if(!visible)return
  if(props.disabled){open.value=false;return}
  menuWidth.value=Math.max(160,trigger.value?.getBoundingClientRect().width||0)
  await nextTick()
  menu.value?.querySelector('[aria-checked="true"]')?.focus({preventScroll:true})
})
watch(()=>props.disabled,value=>{if(value)open.value=false})
onDeactivated(()=>{open.value=false})
onMounted(()=>document.addEventListener('pointerdown',onOutside))
onBeforeUnmount(()=>document.removeEventListener('pointerdown',onOutside))

function onOutside(event){if(open.value&&!trigger.value?.contains(event.target)&&!menu.value?.contains(event.target))open.value=false}
function close(){open.value=false;trigger.value?.focus({preventScroll:true})}
function select(value){if(props.disabled)return;emit('update:modelValue',value);close()}
function onMenuKeydown(event){
  if(event.key==='Escape'){event.preventDefault();close();return}
  if(event.key==='Tab'){close();return}
  const buttons=[...menu.value.querySelectorAll('button')]
  const index=buttons.indexOf(event.target.closest('button'))
  let next
  if(event.key==='ArrowDown')next=(index+1)%buttons.length
  if(event.key==='ArrowUp')next=(index-1+buttons.length)%buttons.length
  if(event.key==='Home')next=0
  if(event.key==='End')next=buttons.length-1
  if(next!==undefined){event.preventDefault();buttons[next]?.focus({preventScroll:true})}
}
</script>

<style scoped>
.trade-option { min-width:0; }
.trade-option :deep(.van-popover__wrapper) { display:block; }
.trade-option-trigger { display:flex; align-items:center; justify-content:space-between; gap:10px; box-sizing:border-box; width:100%; min-width:0; height:40px; padding:0 12px; border:1px solid var(--v2-line); border-radius:7px; background:var(--v2-surface); color:var(--v2-text); font:inherit; font-size:12px; text-align:left; cursor:pointer; }
.trade-option-trigger > span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.trade-option-trigger .van-icon { flex-shrink:0; color:var(--v2-muted); font-size:12px; }
.trade-option-trigger[aria-expanded=true] { border-color:var(--accent-ink); }
.trade-option-trigger:focus-visible { outline:2px solid var(--accent-ink); outline-offset:2px; }
.trade-option-trigger:disabled { cursor:default; opacity:.5; }
.trade-option-popup { box-sizing:border-box; max-width:calc(100vw - 32px); border:1px solid var(--v2-line); border-radius:10px; background:var(--v2-surface); color:var(--v2-text); box-shadow:0 6px 24px rgb(0 0 0 / 16%); font-family:var(--font-sans); }
.trade-option-popup :deep(.van-popover__content) { border-radius:inherit; background:var(--v2-surface); }
.trade-option-list { padding:5px; }
.trade-option-list button { display:flex; align-items:center; justify-content:space-between; gap:16px; width:100%; min-height:44px; padding:10px 12px; border:0; border-radius:6px; background:transparent; color:var(--v2-text); font:inherit; font-size:13px; text-align:left; cursor:pointer; }
.trade-option-list button + button { margin-top:2px; }
.trade-option-list button.selected { background:var(--accent-soft); color:var(--accent-ink); font-weight:500; }
.trade-option-list .van-icon { flex-shrink:0; font-size:15px; }
.trade-option-list button:focus-visible { outline:1px solid var(--accent-ink); outline-offset:-1px; }
@media (hover:hover) { .trade-option-list button:not(.selected):hover { background:var(--v2-surface-2); } }
</style>
