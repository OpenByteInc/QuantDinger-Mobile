<template><span class="model-logo" aria-hidden="true"><img v-if="src && !failed" :src="src" alt="" :class="{ mono }" @error="failed = true"><van-icon v-else name="service-o" /></span></template>
<script setup>
import { computed, ref, watch } from 'vue'
import { modelBrand } from '@/utils/modelBrand'
const props = defineProps({ model: { type: String, default: '' } })
const files = import.meta.glob('../assets/model-logos/*.svg', { eager: true, query: '?url', import: 'default' })
const names = { openai: 'openai', claude: 'claude-color', gemini: 'gemini-color', deepseek: 'deepseek-color', qwen: 'qwen-color', grok: 'grok', meta: 'meta-color', mistral: 'mistral-color', kimi: 'kimi-color', zai: 'zai' }
const brand = computed(() => modelBrand(props.model))
const src = computed(() => files[`../assets/model-logos/${names[brand.value]}.svg`])
const mono = computed(() => ['openai', 'grok', 'zai'].includes(brand.value))
const failed = ref(false)
watch(() => props.model, () => { failed.value = false })
</script>
<style scoped>
.model-logo{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex:0 0 20px}.model-logo img{width:100%;height:100%;object-fit:contain}:global([data-theme="dark"] .model-logo img.mono){filter:invert(1)}
</style>
