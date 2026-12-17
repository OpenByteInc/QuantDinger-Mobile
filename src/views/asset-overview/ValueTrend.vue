<template>
  <div ref="plot" :class="['value-trend', { mini }]" :role="mini ? undefined : 'img'" :aria-hidden="mini" :aria-label="mini ? undefined : label" />
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { init, use } from 'echarts/core'
import { trendArea, trendTooltip } from './chartStyle.mjs'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores'

use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])
const props = defineProps({ points: { type: Array, required: true }, mini: Boolean, change: Number, label: String, currency: { type: String, default: 'USD' }, quote: Boolean })
const plot = ref(null)
const { locale } = useI18n()
const settings = useSettingsStore()
let chart
let observer
function draw () {
  if (!chart) return
  const { points, mini } = props
  if (points.length < 2) return chart.clear()
  const tone = props.change > 0 ? '--v2-green' : props.change < 0 ? '--v2-red' : '--v2-muted'
  const style = getComputedStyle(plot.value)
  const color = style.getPropertyValue(props.change === undefined && !mini && !props.quote ? '--v2-brand' : tone).trim()
  const data = points.map(([at, value]) => [at * 1000, value])
  const fmt = new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: props.quote ? 8 : 2 })
  chart.setOption({
    animation: false,
    grid: { left: mini ? 2 : 5, right: mini ? 2 : 6, top: mini ? 4 : 14, bottom: mini ? 4 : 8 },
    xAxis: { type: 'time', show: false, boundaryGap: [0, 0] },
    yAxis: { type: 'value', show: false, scale: true, min: 'dataMin', max: 'dataMax' },
    tooltip: { ...trendTooltip(style), show: !mini,
      formatter: items => {
        const [at, amount] = items[0].data
        return new Date(at).toLocaleString(locale.value) + '\n' + fmt.format(amount) + ' ' + props.currency
      } },
    series: [{ type: 'line', data, color, clip: false, silent: mini, showSymbol: !mini,
      symbol: 'circle', showAllSymbol: true,
      symbolSize: (_, p) => p.dataIndex === data.length - 1 ? 7 : (data.length <= 12 ? 4 : 0),
      itemStyle: { color: style.getPropertyValue('--v2-bg').trim(), borderWidth: 1.8, borderColor: color },
      lineStyle: { color, width: mini ? 1.6 : 2.3, join: 'round', cap: 'round' },
      areaStyle: mini ? undefined : trendArea(color)
    }]
  }, true)
}
function fit () {
  if (!plot.value?.clientWidth || !plot.value.clientHeight) return
  if (chart) return chart.resize()
  chart = init(plot.value)
  draw()
}
onMounted(() => {
  observer = new ResizeObserver(fit)
  observer.observe(plot.value)
  fit()
})
watch([() => props.points, () => props.change, () => props.currency, locale, () => settings.theme, () => settings.accent], draw, { flush: 'post' })
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<style scoped>
.value-trend { width:100%; height:clamp(124px, 17vh, 168px); }
.value-trend.mini { min-width:0; height:42px; pointer-events:none; }
</style>
