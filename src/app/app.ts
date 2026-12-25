import {
  ChangeDetectorRef,
  Component,
  OnDestroy
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgxEchartsDirective } from 'ngx-echarts';

import { Subscription } from 'rxjs';

import { AgentService } from './services/agent.service';
import { EChartFactoryService } from './services/echart-factory.service';

// =====================================================
// MODELS
// =====================================================

interface FileItem {
  fileName: string;
  downloadUrl: string;
  size?: number;
  type?: string;
}

interface WidgetDefinition {
  widgetId?: string;

  title: string;
  type: string;
  dataSource: string;

  metric?: string;
  valueField?: string;
  aggregation?: string;

  xAxis?: string;
  xaxis?: string;

  yAxis?: string[] | string;
  yaxis?: string[] | string;

  seriesField?: string | null;

  columns?: string[];

  width?: number;
  height?: number;

  drillDown?: boolean;
  chartCategory?: string;
}

// =====================================================
// COMPONENT
// =====================================================

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NgxEchartsDirective
  ],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnDestroy {

  // =====================================================
  // COMPONENT STATE
  // =====================================================

  prompt = '';

  response: any = null;

  loading = false;

  loadingMessage = 'AI Ready';

  chartOptions: Record<string, any> = {};

  private loadingInterval:
    ReturnType<typeof setInterval> | null = null;

  private analyzeSubscription:
    Subscription | null = null;

  private destroyed = false;

  readonly loadingStages = [
    '🧠 Understanding business question...',
    '🔍 Discovering datasets...',
    '⚡ Generating optimized SQL...',
    '📊 Building visualizations...',
    '💡 Generating AI insights...',
    '🚀 Preparing dashboard...'
  ];

  private readonly supportedChartTypes = new Set<string>([
    'MULTI_LINE_CHART',
    'LINE_CHART',
    'AREA_CHART',
    'BAR_CHART',
    'STACKED_BAR',
    'PIE_CHART',
    'DONUT_CHART',
    'SCATTER_PLOT',
    'BUBBLE_CHART',
    'HEATMAP',
    'TREEMAP',
    'FUNNEL_CHART',
    'WATERFALL_CHART'
  ]);

  private readonly numberFormatter =
    new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 2
    });

  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(
    private agentService: AgentService,
    private chartFactory: EChartFactoryService,
    private cdr: ChangeDetectorRef
  ) {}

  // =====================================================
  // ANALYZE USER QUERY
  // =====================================================

  analyze(): void {

    const question = this.prompt?.trim();

    if (!question || this.loading) {
      return;
    }

    this.loading = true;
    this.response = null;
    this.chartOptions = {};

    this.startLoading();

    this.analyzeSubscription?.unsubscribe();

    this.analyzeSubscription =
      this.agentService.analyze(question).subscribe({

        next: (res: any) => {

          if (this.destroyed) {
            return;
          }

          console.log('Dashboard Response:', res);

          this.response = res;

          this.normalizeResponse();

          this.buildCharts();

          this.stopLoading();

          this.cdr.detectChanges();
        },

        error: (error: any) => {

          if (this.destroyed) {
            return;
          }

          console.error('Dashboard analysis failed:', error);

          this.stopLoading();

          alert('Failed to generate dashboard.');

          this.cdr.detectChanges();
        }
      });
  }

  // =====================================================
  // NORMALIZE BACKEND RESPONSE
  // =====================================================

  private normalizeResponse(): void {

    if (!this.response) {
      return;
    }

    if (!this.response.datasets) {
      this.response.datasets = {};
    }

    if (!this.response.layout) {
      this.response.layout = {
        title: 'Analytics Dashboard',
        widgets: []
      };
    }

    if (!Array.isArray(this.response.layout.widgets)) {
      this.response.layout.widgets = [];
    }

    const widgets: WidgetDefinition[] =
      this.response.layout.widgets;

    widgets.forEach((widget, index) => {

      if (!widget) {
        return;
      }

      widget.type = String(widget.type ?? '').toUpperCase();
      widget.dataSource = widget.dataSource || 'tableData';
      widget.title = widget.title || this.defaultWidgetTitle(widget.type);
      widget.widgetId = widget.widgetId || `widget_${index + 1}`;

      // Normalize legacy backend property names.
      if (!widget.xAxis && widget.xaxis) {
        widget.xAxis = widget.xaxis;
      }

      if (!widget.yAxis && widget.yaxis) {
        widget.yAxis = widget.yaxis;
      }

      if (typeof widget.yAxis === 'string') {
        widget.yAxis = [widget.yAxis];
      }

      if (typeof widget.yaxis === 'string') {
        widget.yaxis = [widget.yaxis];
      }

      if (widget.seriesField === widget.xAxis) {
        widget.seriesField = null;
      }

      if (
        widget.type === 'PIE_CHART' ||
        widget.type === 'DONUT_CHART' ||
        widget.type === 'TREEMAP' ||
        widget.type === 'FUNNEL_CHART' ||
        widget.type === 'WATERFALL_CHART'
      ) {
        widget.seriesField = null;
      }
    });

    // Align the primary chart widget with the backend's data-driven chart type
    // when multi-series time data is returned.
    const responseChartType = String(
      this.response?.datasets?.chartType ?? this.response?.chartType ?? ''
    ).toUpperCase();

    if (responseChartType === 'MULTI_LINE_CHART') {
      const primaryChart = widgets.find(w =>
        w && (w.type === 'LINE_CHART' || w.type === 'BAR_CHART' || w.type === 'AREA_CHART')
      );
      if (primaryChart) {
        primaryChart.type = 'MULTI_LINE_CHART';
        if (!primaryChart.xAxis && typeof this.response?.datasets?.xAxis === 'string') {
          primaryChart.xAxis = this.response.datasets.xAxis;
        }
        if (!primaryChart.seriesField && typeof this.response?.datasets?.seriesDimension === 'string') {
          primaryChart.seriesField = this.response.datasets.seriesDimension;
        }
      }
    }
  }

  // =====================================================
  // DEFAULT WIDGET TITLES
  // =====================================================

  private defaultWidgetTitle(type: string): string {

    switch (type) {

      case 'KPI_CARD':
        return 'Metric';

      case 'MULTI_LINE_CHART':
        return 'Multi-Series Trend';

      case 'LINE_CHART':
        return 'Trend Analysis';

      case 'AREA_CHART':
        return 'Area Trend';

      case 'BAR_CHART':
        return 'Comparison';

      case 'STACKED_BAR':
        return 'Composition';

      case 'PIE_CHART':
        return 'Distribution';

      case 'DONUT_CHART':
        return 'Contribution';

      case 'SCATTER_PLOT':
        return 'Correlation Analysis';

      case 'BUBBLE_CHART':
        return 'Bubble Analysis';

      case 'HEATMAP':
        return 'Heatmap Analysis';

      case 'TREEMAP':
        return 'Treemap Analysis';

      case 'FUNNEL_CHART':
        return 'Funnel Analysis';

      case 'WATERFALL_CHART':
        return 'Waterfall Analysis';

      case 'TABLE':
        return 'Detailed Data';

      default:
        return 'Analytics Widget';
    }
  }

  // =====================================================
  // BUILD ALL CHARTS
  // =====================================================

  private buildCharts(): void {

    this.chartOptions = {};

    const widgets: WidgetDefinition[] =
      this.response?.layout?.widgets ?? [];

    widgets.forEach((widget, index) => {

      if (!widget || !this.isChartWidget(widget)) {
        return;
      }

      const dataset = this.getDataset(widget);
      const key = this.getWidgetKey(widget, index);

      if (!dataset.length) {
        console.warn('No dataset available for chart:', widget.title);
        this.chartOptions[key] = {};
        return;
      }

      try {
        const option = this.chartFactory.build(widget, dataset);
        this.chartOptions[key] =
          option && typeof option === 'object' ? option : {};

        console.log(
          'Generated chart:',
          widget.type,
          widget.title,
          this.chartOptions[key]
        );
      } catch (error) {
        console.error('Chart generation failed:', widget.title, error);
        this.chartOptions[key] = {};
      }
    });
  }

  // =====================================================
  // CHART IDENTIFICATION
  // =====================================================

  isChartWidget(widget: WidgetDefinition): boolean {
    if (!widget?.type) {
      return false;
    }

    return this.supportedChartTypes.has(widget.type.toUpperCase());
  }

  // =====================================================
  // UNIQUE WIDGET KEY
  // =====================================================

  private getWidgetKey(
    widget: WidgetDefinition,
    index: number
  ): string {
    return `${widget.widgetId || 'widget'}_${index}`;
  }

  // =====================================================
  // GET CHART OPTIONS
  // =====================================================

  getChartOption(widget: WidgetDefinition): any {

    const widgets: WidgetDefinition[] =
      this.response?.layout?.widgets ?? [];

    const index = widgets.indexOf(widget);

    if (index < 0) {
      return {};
    }

    const key = this.getWidgetKey(widget, index);
    return this.chartOptions[key] ?? {};
  }

  // =====================================================
  // GET DATASET
  // =====================================================

  getDataset(widget: WidgetDefinition): any[] {
    if (!widget) {
      return [];
    }

    const source = widget.dataSource || 'tableData';
    const dataset = this.response?.datasets?.[source];

    return Array.isArray(dataset) ? dataset : [];
  }

  // =====================================================
  // TABLE COLUMNS
  // =====================================================

  getColumnsFromDataset(widget: WidgetDefinition): string[] {

    const dataset = this.getDataset(widget);

    if (!dataset.length) {
      return [];
    }

    const availableColumns = [
      ...new Set(
        dataset.flatMap(row =>
          row && typeof row === 'object' ? Object.keys(row) : []
        )
      )
    ];

    if (Array.isArray(widget.columns) && widget.columns.length) {
      const selected = widget.columns.filter(column =>
        availableColumns.includes(column)
      );

      if (selected.length) {
        return selected;
      }
    }

    return availableColumns;
  }

  // =====================================================
  // COLUMN DISPLAY NAME
  // =====================================================

  prettyColumn(column: string): string {
    if (!column) {
      return '';
    }

    return column
      .replace(/_/g, ' ')
      .replace(/\b\w/g, character => character.toUpperCase());
  }

  // =====================================================
  // FORMAT TABLE AND KPI VALUES
  // =====================================================

  formatValue(value: any): string {

    if (value === null || value === undefined) {
      return '';
    }

    if (typeof value === 'number') {
      return Number.isFinite(value) ? this.numberFormatter.format(value) : '';
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    if (typeof value === 'string') {
      const text = value.trim();
      const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);

      if (match) {
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const date = new Date(Date.UTC(year, month - 1, day));

        if (
          date.getUTCFullYear() === year &&
          date.getUTCMonth() === month - 1 &&
          date.getUTCDate() === day
        ) {
          return date.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC'
          });
        }
      }

      return text;
    }

    return String(value);
  }

  // =====================================================
  // KPI CALCULATION
  // =====================================================

  getKpiValue(widget: WidgetDefinition): number {

    const dataset = this.getDataset(widget);

    if (!dataset.length) {
      return 0;
    }

    const aggregation = String(
      widget.aggregation || widget.metric || 'SUM'
    ).toUpperCase();

    const field = widget.valueField;

    if (aggregation === 'COUNT' && !field) {
      return dataset.length;
    }

    if (!field) {
      console.warn('KPI valueField missing:', widget.title);
      return 0;
    }

    const values: number[] = dataset
      .map(row => row?.[field])
      .filter(value => value !== null && value !== undefined && value !== '')
      .map(value => Number(value))
      .filter(value => Number.isFinite(value));

    if (!values.length) {
      return 0;
    }

    switch (aggregation) {

      case 'COUNT':
        return values.length;

      case 'SUM':
      case 'TOTAL':
        return values.reduce((sum, value) => sum + value, 0);

      case 'AVG':
      case 'AVERAGE':
        return values.reduce((sum, value) => sum + value, 0) / values.length;

      case 'MIN':
      case 'MINIMUM':
        return Math.min(...values);

      case 'MAX':
      case 'MAXIMUM':
        return Math.max(...values);

      default:
        console.warn('Unsupported KPI aggregation:', aggregation);
        return 0;
    }
  }

  // =====================================================
  // FILE SIZE FORMATTING
  // =====================================================

  getFileSize(size: number | undefined): string {
    if (size === undefined || size === null || size < 0) {
      return '';
    }
    if (size === 0) {
      return '0 B';
    }
    if (size < 1024) {
      return `${size} B`;
    }
    const kb = size / 1024;
    if (kb < 1024) {
      return `${kb.toFixed(1)} KB`;
    }
    return `${(kb / 1024).toFixed(1)} MB`;
  }

  // =====================================================
  // FILE DOWNLOAD URL
  // =====================================================

  downloadUrl(url: string): string {
    if (!url) {
      return '';
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return `http://localhost:8090${url.startsWith('/') ? '' : '/'}${url}`;
  }

  // =====================================================
  // LOADING ANIMATION
  // =====================================================

  private startLoading(): void {
    this.stopLoadingInterval();
    let index = 0;
    this.loadingMessage = this.loadingStages[0];

    this.loadingInterval = setInterval(() => {
      if (this.destroyed) {
        this.stopLoadingInterval();
        return;
      }
      index = (index + 1) % this.loadingStages.length;
      this.loadingMessage = this.loadingStages[index];
      this.cdr.detectChanges();
    }, 1400);
  }

  // =====================================================
  // OPPORTUNITY ROW HIGHLIGHTING
  // =====================================================

  isOpportunityRow(row: any): boolean {
    if (!row || typeof row !== 'object') {
      return false;
    }

    const flagField = Object.keys(row).find(field => {
      const name = field.toLowerCase();
      return name.includes('opportunity') || name.includes('flag');
    });

    if (!flagField) {
      return false;
    }

    const value = row[flagField];

    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'number') {
      return value === 1;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      return (
        normalized === 'true' ||
        normalized === 'yes' ||
        normalized === '1' ||
        normalized === 'opportunity'
      );
    }

    return false;
  }

  // =====================================================
  // STOP LOADING
  // =====================================================

  private stopLoading(): void {
    this.loading = false;
    this.loadingMessage = 'AI Ready';
    this.stopLoadingInterval();
  }

  private stopLoadingInterval(): void {
    if (this.loadingInterval !== null) {
      clearInterval(this.loadingInterval);
      this.loadingInterval = null;
    }
  }

  // =====================================================
  // COMPONENT CLEANUP
  // =====================================================

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopLoadingInterval();
    this.analyzeSubscription?.unsubscribe();
    this.analyzeSubscription = null;
  }
}