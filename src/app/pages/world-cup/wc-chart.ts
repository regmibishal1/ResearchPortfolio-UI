import {
  CategoryScale,
  Chart,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  TimeScale,
  Tooltip,
} from 'chart.js'

// The two World Cup charts are line charts, so only those pieces are registered.
Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  TimeScale,
  Legend,
  Tooltip
)

export { Chart }

export const AXIS_COLOR = '#a0a0b8'
export const GRID_COLOR = 'rgba(255,255,255,0.05)'
