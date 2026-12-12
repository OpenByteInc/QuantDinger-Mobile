<template>
  <figure class="research-chart" role="img" :aria-label="label">
    <div ref="canvas" class="research-chart__canvas"></div>
  </figure>
</template>

<script>
import { markRaw } from 'vue'
import { buildResearchChartOption } from '@/utils/researchCharts.mjs'

async function loadEcharts (option) {
  const type = option.series[0]?.type
  const chart = type === 'graph'
    ? import('@/utils/researchCharts/graph.mjs')
    : type === 'pie' ? import('@/utils/researchCharts/pie.mjs') : import('@/utils/researchCharts/cartesian.mjs')
  const [runtime, series, zoom] = await Promise.all([
    import('@/utils/mobileEcharts.mjs'),
    chart,
    option.dataZoom ? import('@/utils/researchCharts/zoom.mjs') : null
  ])
  const echarts = runtime.default
  echarts.use(series.default)
  if (zoom) echarts.use(zoom.default)
  return echarts
}

export default {
  name: 'ResearchChart',
  props: {
    spec: { type: Object, required: true },
    label: { type: String, default: '' }
  },
  data() {
    return {
      chart: null,
      resizeObserver: null,
      disposed: false,
      revision: 0
    }
  },
  watch: {
    spec: {
      deep: true,
      handler() {
        this.$nextTick(this.renderChart)
      }
    }
  },
  mounted() {
    this.renderChart()
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.chart?.resize())
      this.resizeObserver.observe(this.$el)
    } else {
      window.addEventListener('resize', this.resizeChart)
    }
  },
  beforeUnmount() {
    this.disposed = true
    this.resizeObserver?.disconnect()
    window.removeEventListener('resize', this.resizeChart)
    this.chart?.dispose()
    this.chart = null
  },
  methods: {
    resizeChart() {
      this.chart?.resize()
    },
    palette() {
      const styles = window.getComputedStyle(this.$el)
      const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback
      return {
        accent: read('--accent', '#0f6f4f'),
        text: read('--text', '#182018'),
        muted: read('--text-2', '#70766c'),
        border: read('--border', 'rgba(24, 32, 24, 0.14)'),
        tooltip: read('--surface', '#fffdf7')
      }
    },
    async renderChart() {
      if (!this.$refs.canvas || !this.spec) return
      const revision = ++this.revision
      const option = buildResearchChartOption(this.spec, this.palette())
      const echarts = await loadEcharts(option)
      if (this.disposed || revision !== this.revision || !this.$refs.canvas) return
      if (!this.chart) this.chart = markRaw(echarts.init(this.$refs.canvas, null, { renderer: 'canvas' }))
      this.chart.setOption(option, true)
      this.chart.resize()
    }
  }
}
</script>

<style scoped>
.research-chart {
  margin: 10px 0;
  padding: 6px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
}

.research-chart__canvas {
  width: 100%;
  height: 248px;
}

@media (max-width: 430px) {
  .research-chart__canvas {
    height: 224px;
  }
}
</style>
