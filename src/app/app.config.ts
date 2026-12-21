import { ApplicationConfig } from '@angular/core';

import { provideRouter } from '@angular/router';

import { provideHttpClient } from '@angular/common/http';

import { provideEchartsCore } from 'ngx-echarts';

import { routes } from './app.routes';

// =====================================================
// ECHARTS CORE
// =====================================================

import * as echarts from 'echarts/core';

// =====================================================
// CHART TYPES
// =====================================================

import {
  LineChart,
  BarChart,
  PieChart,
  ScatterChart,
  HeatmapChart,
  TreemapChart,
  FunnelChart
} from 'echarts/charts';

// =====================================================
// ECHARTS COMPONENTS
// =====================================================

import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DatasetComponent,
  TransformComponent,
  DataZoomComponent,
  DataZoomInsideComponent,
  DataZoomSliderComponent,
  VisualMapComponent,
  ToolboxComponent,
  MarkPointComponent,
  MarkLineComponent
} from 'echarts/components';

// =====================================================
// RENDERER
// =====================================================

import {
  CanvasRenderer
} from 'echarts/renderers';

// =====================================================
// REGISTER ECHARTS MODULES
// =====================================================

echarts.use([

  // Basic charts
  LineChart,
  BarChart,
  PieChart,

  // Advanced charts
  ScatterChart,
  HeatmapChart,
  TreemapChart,
  FunnelChart,

  // Components
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,

  DatasetComponent,
  TransformComponent,

  DataZoomComponent,
  DataZoomInsideComponent,
  DataZoomSliderComponent,

  VisualMapComponent,

  ToolboxComponent,
  MarkPointComponent,
  MarkLineComponent,

  // Renderer
  CanvasRenderer
]);

// =====================================================
// ANGULAR APPLICATION CONFIGURATION
// =====================================================

export const appConfig: ApplicationConfig = {

  providers: [

    provideRouter(routes),

    provideHttpClient(),

    provideEchartsCore({
      echarts
    })

  ]
};