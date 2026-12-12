import * as echarts from 'echarts/core'
import { LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([LegendComponent, TitleComponent, TooltipComponent, CanvasRenderer])

export default echarts
