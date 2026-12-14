<template>
  <section class="welcome" :class="{ compact: connected }">
    <div>
      <h2>{{ tr(connected ? 'emptyScopeTitle' : 'startTitle') }}</h2>
      <p>{{ tr(connected ? 'emptyScopeHint' : 'startHint') }}</p>
      <button v-if="!connected" type="button" :disabled="busy" @click="$emit('entry')">
        <van-icon name="plus" aria-hidden="true" />{{ tr('addPosition') }}
      </button>
    </div>
    <svg viewBox="0 0 144 126" fill="none" aria-hidden="true" focusable="false">
      <circle cx="78" cy="64" r="57" fill="currentColor" opacity=".07"/>
      <circle cx="78" cy="64" r="50" stroke="currentColor" stroke-dasharray="2 5" opacity=".24"/>
      <g transform="rotate(-12 66 65)">
        <rect x="20" y="23" width="87" height="78" rx="12" fill="currentColor" opacity=".28"/>
        <rect x="20" y="29" width="87" height="78" rx="12" fill="currentColor"/>
        <path d="M29 42h16M29 49h9" stroke="white" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g transform="rotate(8 87 69)">
        <rect x="46" y="34" width="82" height="73" rx="11" fill="var(--ink)" opacity=".09"/>
        <rect x="44" y="30" width="82" height="73" rx="11" fill="var(--sheet)" stroke="var(--edge)"/>
        <g stroke-width="7">
          <circle cx="73" cy="59" r="14" stroke="currentColor" opacity=".16"/>
          <circle cx="73" cy="59" r="14" stroke="currentColor" stroke-dasharray="53 90" transform="rotate(-90 73 59)"/>
          <circle cx="73" cy="59" r="14" stroke="var(--green)" stroke-dasharray="20 90" transform="rotate(139 73 59)"/>
        </g>
        <path d="M98 52h15M98 60h10M98 68h12" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".36"/>
        <path d="M57 89l12-5 11 3 15-7 8 2 10-6" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <path d="M110 4q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10Z" fill="currentColor"/>
      <circle cx="18" cy="98" r="4" fill="var(--green)"/>
    </svg>
  </section>
</template>

<script setup>
defineProps({ tr: { type: Function, required: true }, connected: Boolean, busy: Boolean })
defineEmits(['entry'])
</script>

<style scoped>
.welcome {
  display:grid;
  grid-template-columns:minmax(0,1fr) 33%;
  align-items:center;
  gap:6px;
  padding-block:5px;
  overflow-wrap:anywhere;
}
h2 {margin:0;font-size:clamp(18px,5vw,21px);font-weight:650;line-height:1.35;letter-spacing:-.02em}
p {margin:6px 0 0;color:var(--sub);font-size:13px;line-height:1.6}
svg {width:100%;color:var(--brand)}
button {
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:6px;
  border:0;
  padding:8px 16px;
  min-height:42px;
  margin-top:16px;
  border-radius:var(--control-radius);
  font:inherit;
  font-weight:600;
  background:var(--action-color);
  color:var(--text-on-action);
  cursor:pointer;
}
button:active {opacity:.8}
.compact {padding-block:0;grid-template-columns:minmax(0,1fr) 22%}
.compact h2 {font-size:16px}
.compact p {margin-top:4px}
</style>
