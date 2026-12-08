<template>
  <span class="asset-logo" :class="{ 'is-crypto': asset.market === 'Crypto', 'has-logo': loaded }" aria-hidden="true">
    <span v-if="!loaded" class="asset-monogram" :class="{ 'is-long': monogram.length > 3 }">{{ monogram }}</span>
    <img v-if="source" :key="source" :src="source" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" :class="{ loaded }" @load="loaded = true" @error="nextSource" />
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { assetMonogram, assetLogoSources } from '@/utils/assetLogo'

const props = defineProps({ asset: { type: Object, required: true } })
const sourceKey = computed(() => assetLogoSources(props.asset).join('\n'))
const monogram = computed(() => assetMonogram(props.asset))
const sourceIndex = ref(0)
const loaded = ref(false)
const source = computed(() => sourceKey.value.split('\n')[sourceIndex.value] || '')

function nextSource() {
  loaded.value = false
  sourceIndex.value += 1
}

watch(sourceKey, () => {
  sourceIndex.value = 0
  loaded.value = false
})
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
