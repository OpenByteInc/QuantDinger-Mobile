<template>
  <span ref="root" class="asset-logo" :class="{ 'is-crypto': asset.market === 'Crypto', 'has-logo': !!source }" aria-hidden="true">
    <svg v-if="coin === 'BTC'" viewBox="0 0 32 32" class="coin" focusable="false">
      <circle cx="16" cy="16" r="16" fill="#f7931a" />
      <g transform="rotate(14 16 16)" fill="white">
        <path fill-rule="evenodd" d="M9 8.8h8c4.5 0 6 1.9 6 4.1 0 1.4-.7 2.4-2 3 1.9.6 2.7 1.9 2.7 3.5 0 3-2.2 4.3-6.8 4.3H9v-2.4h2.1V11.1H9zm6 2.4v3.7h1.6c1.6 0 2.6-.6 2.6-1.9 0-1.2-1-1.8-2.8-1.8zm0 6v4.1h1.7c2.2 0 3.1-.7 3.1-2.1 0-1.3-1.2-2-3.3-2z"/>
        <path d="M13 6h1.7v3.3H13zm3.5 0h1.7v3.3h-1.7zM13 23h1.7v3.4H13zm3.5 0h1.7v3.4h-1.7z"/>
      </g>
    </svg>
    <svg v-else-if="coin === 'ETH'" viewBox="0 0 32 32" class="coin" focusable="false">
      <circle cx="16" cy="16" r="16" fill="#27314d"/>
      <path fill="#a1b7ff" d="M16 4 8.5 16 16 20.2zM16 28l-7.5-10 7.5 4.4z"/>
      <path fill="#5c7ae9" d="m16 4 7.5 12-7.5 4.2zM16 28l7.5-10-7.5 4.4z"/>
      <path fill="#243c86" opacity=".55" d="m8.5 16 7.5-3.2 7.5 3.2-7.5 4.2z"/>
    </svg>
    <span v-else-if="!source" class="asset-monogram" :class="{ 'is-long': monogram.length > 3 }">{{ monogram }}</span>
    <img v-else :src="source" alt="" draggable="false" @error="source = ''" />
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { assetMonogram, assetLogoSources } from '@/utils/assetLogo'
import { observeLogo } from '@/utils/assetLogoCache.mjs'

const props = defineProps({ asset: { type: Object, required: true } })
const root = ref(null)
const source = ref('')
const monogram = computed(() => assetMonogram(props.asset))
const coin = computed(() => props.asset.market === 'Crypto' ? monogram.value : '')
const sourceKey = computed(() => ['BTC', 'ETH'].includes(coin.value) ? '' : assetLogoSources(props.asset).join('\n'))

watch([root, sourceKey], ([element, key], previous, onCleanup) => {
  source.value = ''
  if (element && key) onCleanup(observeLogo(element, key.split('\n'), data => { source.value = data }))
}, { flush: 'post' })
</script>

<style scoped>
.asset-logo { position: relative; display: inline-grid; place-items: center; flex-shrink: 0; width: 32px; height: 32px; overflow: hidden; border-radius: 50%; background: var(--v2-surface-2); color: var(--v2-text); box-shadow: inset 0 0 0 1px var(--v2-line); }
.coin { width:100%; height:100%; }
.asset-monogram { font-size: var(--logo-font, 10px); line-height: 1; font-weight: 650; letter-spacing: -.02em; }
.asset-monogram.is-long { font-size: 8px; letter-spacing: -.04em; }
.asset-logo.is-crypto:not(.has-logo) { background: color-mix(in srgb, var(--v2-brand) 7%, var(--v2-surface)); color: var(--v2-brand-strong); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--v2-brand) 16%, var(--v2-line)); }
.asset-logo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; border-radius: inherit; }
.asset-logo.has-logo { background: #fff; box-shadow: none; }
.asset-logo.has-logo::after { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 1px solid var(--v2-line); pointer-events: none; }
</style>
