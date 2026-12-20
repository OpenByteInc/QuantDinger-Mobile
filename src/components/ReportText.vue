<template>
  <template v-for="(part, index) in parts" :key="index">
    <bdi v-if="index % 2" dir="ltr">{{ part }}</bdi>
    <template v-else>{{ part }}</template>
  </template>
</template>

<script setup>
import { computed } from 'vue'
import { reportProseParts } from '@/utils/professionalReport'

const props = defineProps({ text: { type: String, required: true } })
const parts = computed(() => reportProseParts(props.text))
</script>
