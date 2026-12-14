<template>
  <span ref="root" class="asset-logo" :class="{ 'is-crypto': asset.market === 'Crypto', 'has-logo': !!source }" aria-hidden="true">
    <span v-if="!source" class="asset-monogram" :class="{ 'is-long': monogram.length > 3 }">{{ monogram }}</span>
    <img v-if="source" :src="source" class="loaded" alt="" draggable="false" @error="source = ''" />
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { assetMonogram, assetLogoSources } from '@/utils/assetLogo'
import { observeLogo } from '@/utils/assetLogoCache.mjs'

const props = defineProps({ asset: { type: Object, required: true } })
const root = ref(null)
const source = ref('')
const sourceKey = computed(() => assetLogoSources(props.asset).join('\n'))
const monogram = computed(() => assetMonogram(props.asset))

watch([root, sourceKey], ([element, key], previous, onCleanup) => {
  source.value = ''
  if (element && key) onCleanup(observeLogo(element, key.split('\n'), data => { source.value = data }))
}, { flush: 'post' })
</script>

<style scoped>
.asset-logo { position: relative; display: inline-grid; place-items: center; flex-shrink: 0; width: 32px; height: 32px; overflow: hidden; border-radius: 50%; background: var(--v2-surface-2); color: var(--v2-text); box-shadow: inset 0 0 0 1px var(--v2-line); }
.asset-monogram { font-size: 10px; line-height: 1; font-weight: 650; letter-spacing: -.02em; }
.asset-monogram.is-long { font-size: 8px; letter-spacing: -.04em; }
.asset-logo.is-crypto:not(.has-logo) { background: color-mix(in srgb, var(--v2-brand) 7%, var(--v2-surface)); color: var(--v2-brand-strong); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--v2-brand) 16%, var(--v2-line)); }
.asset-logo img { position: absolute; inset: 0; width: 100%; height: 100%; padding: 4px; box-sizing: border-box; object-fit: contain; opacity: 0; }
.asset-logo img.loaded { opacity: 1; }
.asset-logo.has-logo { background: #fff; border-radius: 9px; box-shadow: none; }
</style>
