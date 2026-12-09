<template>
  <svg class="shell-nav-icon" :class="{ 'is-active': active }" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <g v-if="name === 'strategy'">
      <path class="icon-surface" d="m3.5 10 7.3-6.2a1.9 1.9 0 0 1 2.4 0l7.3 6.2v9a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19Z" />
    </g>
    <g v-else-if="name === 'live'">
      <rect class="icon-surface" x="3" y="3" width="18" height="18" rx="5.5" />
      <path class="play-mark" d="m10 8 6 4-6 4Z" />
    </g>
    <g v-else-if="name === 'research'">
      <path class="icon-surface" d="M7 3.5h10a4 4 0 0 1 4 4V14a4 4 0 0 1-4 4H9l-5 3v-4.4A4 4 0 0 1 3 14V7.5a4 4 0 0 1 4-4Z" />
      <path d="m7 12.5 3-3 3 2.5 4-4" />
    </g>
    <g v-else-if="name === 'indicator'">
      <path d="M5 3v4m0 6v8m7-18v9m0 5v4m7-18v2m0 6v10" />
      <rect class="icon-surface" x="3" y="7" width="4" height="6" rx="1" />
      <rect class="icon-surface" x="10" y="12" width="4" height="5" rx="1" />
      <rect class="icon-surface" x="17" y="5" width="4" height="6" rx="1" />
    </g>
    <g v-else-if="name === 'profile'">
      <circle class="icon-surface" cx="12" cy="7" r="3.5" />
      <path class="icon-surface" d="M4 20v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1Z" />
    </g>
  </svg>
</template>

<script setup>
defineProps({
  name: { type: String, required: true },
  active: { type: Boolean, default: false }
})
</script>

<style scoped>
.shell-nav-icon { display: block; flex-shrink: 0; }
.icon-surface, .play-mark { fill: currentColor; fill-opacity: 0; transition: fill-opacity 160ms ease; }
.is-active { stroke-width: 1.9; }
.is-active .icon-surface { fill-opacity: .12; }
.is-active .play-mark { fill-opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .icon-surface, .play-mark { transition: none; }
}
</style>
