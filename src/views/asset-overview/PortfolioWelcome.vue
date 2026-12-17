<template>
  <section class="welcome" :class="{ compact: connected }">
    <img src="@/assets/slogo.png" alt="" width="86" height="86" />
    <h2>{{ tr(connected ? 'emptyScopeTitle' : 'startTitle') }}</h2>
    <p>{{ tr(connected ? 'emptyScopeHint' : 'startHint') }}</p>
    <template v-if="!connected">
      <button type="button" :disabled="busy" @click="$emit('connect')">{{ tr('quickConnect') }}</button>
      <button type="button" class="secondary" :disabled="busy" @click="$emit('picture')">{{ tr('uploadShot') }}</button>
      <button type="button" class="manual" :disabled="busy" @click="$emit('entry')">{{ tr('addPosition') }}</button>
    </template>
  </section>
</template>

<script setup>
defineProps({ tr: { type: Function, required: true }, connected: Boolean, busy: Boolean })
defineEmits(['entry', 'connect', 'picture'])
</script>

<style scoped>
.welcome { display:grid; justify-items:center; gap:10px; padding:22px 0 12px; text-align:center; }
.welcome img { border-radius:50%; object-fit:cover; }
.welcome h2 { margin:6px 0 0; font-size:24px; letter-spacing:-.03em; }
.welcome p { margin:0 0 12px; font-size:14px; line-height:1.6; color:var(--sub); }
.welcome button { width:100%; min-height:48px; border:none; border-radius:13px; background:var(--action-color); color:var(--text-on-action); font:inherit; font-weight:650; }
.welcome .secondary { background:var(--ground); color:var(--ink); }
.welcome .manual { background:transparent; color:var(--action); }
.compact { padding-block:12px; }
.compact img { width:54px; height:54px; }
.compact h2 { font-size:19px; }
</style>
