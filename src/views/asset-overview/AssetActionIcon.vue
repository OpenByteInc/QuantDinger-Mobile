<template>
  <svg class="action-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
    stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <g v-if="name === 'review'">
      <path d="M10 4H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-5" />
      <path d="m6.5 15 3.5-4 3 2.5 3-3M17.5 2l1.2 3.3L22 6.5l-3.3 1.2-1.2 3.3-1.2-3.3L13 6.5l3.3-1.2Z" />
    </g>
    <g v-else-if="name === 'report'">
      <path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M8 7.5h6M8 12h3" />
      <circle cx="17" cy="16.5" r="4.5" />
      <path d="M17 14.5v2l1.4 1" />
    </g>
    <g v-else-if="name === 'connect'">
      <path d="M9 15l6-6m-4 8-2 2a4.25 4.25 0 1 1-6-6l3-3a4.25 4.25 0 0 1 6 0m1-3 2-2a4.25 4.25 0 1 1 6 6l-3 3a4.25 4.25 0 0 1-6 0" />
    </g>
    <g v-else-if="name === 'add'">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M12 8v8m-4-4h8" />
    </g>
    <g v-else-if="name === 'market'">
      <path d="M4 12v7a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-7M2 9l2-5.5h16L22 9M2 9a3.33 3.33 0 0 0 6.67 0 3.33 3.33 0 0 0 6.66 0A3.33 3.33 0 0 0 22 9M9.5 20.5v-5h5v5" />
    </g>
    <path v-else-if="name === 'watch'" d="m12 2 3.1 6.3 7 1-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-1Z" />
    <g v-else-if="name === 'chart'">
      <path d="M4 3v16a1 1 0 0 0 1 1h16M9 15v-5m5 5V4m5 11V8" />
    </g>
    <g v-else-if="name === 'positions'">
      <path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5" />
    </g>
    <g v-else-if="name === 'profit'">
      <path d="M3 4v16h18M6 14l5-5 4 3 6-7m-5 0h5v5" />
    </g>
    <g v-else-if="name === 'exposure'">
      <path d="M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9.2 9.2 0 0 0-8-8Z" />
    </g>
    <g v-else-if="name === 'practice'">
      <path d="M18 8V5a1.5 1.5 0 0 0-1.8-1.5L5 5.5A2.5 2.5 0 0 0 3 8v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H3m18 4h-5a2 2 0 0 0 0 4h5" />
    </g>
  </svg>
</template>

<script setup>
defineProps({ name: { type: String, required: true } })
</script>
