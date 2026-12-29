import {
  ChangeDetectorRef,
  Component,
  OnDestroy
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgxEchartsDirective } from 'ngx-echarts';

import { Subscription } from 'rxjs';

import { AgentService, AgentStreamEvent } from './services/agent.service';
import { EChartFactoryService } from './services/echart-factory.service';
import { AgentStepLogItem, WidgetDefinition } from './model/widget-definition';

// =====================================================
// MODELS
// =====================================================

interface FileItem {
  fileName: string;
  downloadUrl: string;
  size?: number;
  type?: string;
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

  sessionId = this.createSessionId();

  connectionId = 'default';

  activeFilters: Record<string, string> = {};

  private basePrompt = '';

  streamSteps: AgentStepLogItem[] = [];

  showTraceDrawer = false;

  sqlCopied = false;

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

  private readonly monthNameToIndex: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12'
  };

  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(
    private agentService: AgentService,
    private chartFactory: EChartFactoryService,
    private cdr: ChangeDetectorRef
  ) {}

  // =====================================================
  // ANALYZE USER QUERY (SSE + DRILL-DOWN + FALLBACK)
  // =====================================================

  analyze(overridePrompt?: string, drillDownFilters?: Record<string, string>): void {

    const rawInput = (overridePrompt ?? this.prompt)?.trim();

    if (!rawInput || this.loading) {
      return;
    }

    if (drillDownFilters) {
      if (!this.basePrompt) {
        this.basePrompt = this.stripDrillDownSuffix(
          this.stripDrillDownSuffix(this.response?.prompt || this.prompt) || rawInput
        );
      }
      this.activeFilters = {
        ...this.activeFilters,
        ...drillDownFilters
      };
    } else if (overridePrompt !== undefined) {
      const cleaned = this.stripDrillDownSuffix(overridePrompt);
      if (!this.hasActiveFilters() || cleaned !== this.basePrompt) {
        this.basePrompt = cleaned;
      }
    } else {
      const cleaned = this.stripDrillDownSuffix(this.prompt);
      if (!this.hasActiveFilters() || cleaned !== this.basePrompt) {
        this.basePrompt = cleaned;
      }
    }

    const question = this.rebuildPromptFromFilters() || rawInput;
    this.prompt = question;

    this.loading = true;
    this.response = null;
    this.chartOptions = {};
    this.streamSteps = [];

    this.startLoading();

    this.analyzeSubscription?.unsubscribe();

    let receivedComplete = false;

    this.analyzeSubscription = this.agentService.streamAnalyze({
      sessionId: this.sessionId,
      connectionId: this.connectionId,
      message: question,
      drillDownFilters: this.activeFilters,
      includeDashboard: true
    }).subscribe({
      next: (evt: AgentStreamEvent) => {
        if (this.destroyed) {
          return;
        }

        if (evt.event === 'session' && evt.data?.sessionId) {
          this.sessionId = String(evt.data.sessionId);
          this.cdr.detectChanges();
          return;
        }

        if (evt.event === 'step' && evt.data) {
          this.stopLoadingInterval();
          const stepItem = evt.data as AgentStepLogItem;
          this.streamSteps = [...this.streamSteps, stepItem];
          this.loadingMessage = `Step ${stepItem.step ?? this.streamSteps.length}: ${stepItem.toolName ?? 'agent'} (${stepItem.status ?? 'RUNNING'})`;
          this.cdr.detectChanges();
          return;
        }

        if (evt.event === 'complete' && evt.data) {
          receivedComplete = true;
          this.applyCompletedResponse(evt.data);
          return;
        }

        if (evt.event === 'error') {
          console.warn('Stream error event:', evt.data);
        }
      },
      error: (streamError: any) => {
        if (this.destroyed || receivedComplete) {
          return;
        }
        console.warn('SSE stream failed, falling back to /api/analyze:', streamError);
        this.fallbackAnalyze(question);
      },
      complete: () => {
        if (this.destroyed) {
          return;
        }
        if (this.loading && !receivedComplete) {
          this.fallbackAnalyze(question);
        }
      }
    });
  }

  private fallbackAnalyze(question: string): void {
    this.analyzeSubscription?.unsubscribe();
    this.analyzeSubscription =
      this.agentService.analyze(question).subscribe({

        next: (res: any) => {

          if (this.destroyed) {
            return;
          }

          this.applyCompletedResponse(res);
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

  private applyCompletedResponse(res: any): void {
    console.log('Dashboard Response:', res);

    this.response = res;

    this.normalizeResponse();

    this.buildCharts();

    this.stopLoading();

    this.cdr.detectChanges();
  }

  // =====================================================
  // MULTI-TURN DRILL-DOWN HELPERS
  // =====================================================

  onChartClick(event: any, widget: WidgetDefinition): void {
    if (!event) {
      return;
    }

    const nextFilters: Record<string, string> = {};
    const xField = widget?.xAxis ?? widget?.xaxis ?? 'bucket';
    const seriesField = widget?.seriesField;

    if (event.name !== undefined && event.name !== null && String(event.name).trim() !== '') {
      const rawName = String(event.name).trim();
      nextFilters[xField] = this.isMonthLikeField(xField)
        ? this.normalizeMonthFilter(rawName)
        : rawName;
    }

    if (seriesField && event.seriesName && !String(event.seriesName).includes(' - ')) {
      nextFilters[seriesField] = String(event.seriesName).trim();
    }

    if (!Object.keys(nextFilters).length) {
      return;
    }

    if (!this.basePrompt) {
      this.basePrompt = this.stripDrillDownSuffix(this.response?.prompt || this.prompt || 'Analyze selection');
    }

    this.activeFilters = {
      ...this.activeFilters,
      ...nextFilters
    };

    const nextPrompt = this.rebuildPromptFromFilters();
    this.analyze(nextPrompt);
  }

  removeFilter(key: string): void {
    const updated = { ...this.activeFilters };
    delete updated[key];
    this.activeFilters = updated;

    const nextPrompt = this.rebuildPromptFromFilters();
    this.prompt = nextPrompt;

    if (!this.hasActiveFilters()) {
      this.sessionId = this.createSessionId();
    }

    if (nextPrompt.trim() && !this.loading) {
      this.analyze(nextPrompt);
    }
  }

  clearFiltersAndSession(): void {
    this.activeFilters = {};
    this.prompt = this.basePrompt || this.stripDrillDownSuffix(this.prompt);
    this.basePrompt = '';
    this.streamSteps = [];
    this.sessionId = this.createSessionId();
  }

  getActiveFilterEntries(): [string, string][] {
    return Object.entries(this.activeFilters).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  }

  toggleTraceDrawer(): void {
    this.showTraceDrawer = !this.showTraceDrawer;
  }

  formatWidgetType(type: string | undefined): string {
    return String(type ?? '').replace(/_/g, ' ');
  }

  copySql(sql: string): void {
    if (!sql || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    navigator.clipboard.writeText(sql).then(() => {
      this.sqlCopied = true;
      this.cdr.detectChanges();
      setTimeout(() => {
        this.sqlCopied = false;
        this.cdr.detectChanges();
      }, 1800);
    });
  }

  private hasActiveFilters(): boolean {
    return this.getActiveFilterEntries().length > 0;
  }

  private isMonthLikeField(field: string): boolean {
    const lower = field.toLowerCase();
    return lower === 'month' || lower.endsWith('_month') || lower.includes('month');
  }

  private stripDrillDownSuffix(text: string): string {
    return (text ?? '')
      .replace(/\s*\(drill down:[^)]*\)\s*/gi, ' ')
      .replace(/\s*\|\s*Filters:.*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private rebuildPromptFromFilters(): string {
    const base = this.basePrompt || this.stripDrillDownSuffix(this.prompt);
    const entries = this.getActiveFilterEntries();
    if (!entries.length) {
      return base;
    }
    const summary = entries.map(([k, v]) => `${k}=${v}`).join(', ');
    return base ? `${base} (drill down: ${summary})` : `drill down: ${summary}`;
  }

  private normalizeMonthFilter(value: string): string {
    const trimmed = value.trim();
    const tzTimestampMatch = trimmed.match(/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i);
    if (tzTimestampMatch) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        const year = parsed.getFullYear();
        const month = String(parsed.getMonth() + 1).padStart(2, '0');
        return `${year}-${month}`;
      }
    }
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})(?:-\d{2})?/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}`;
    }
    const labelMatch = trimmed.match(/^(?:\d{1,2}\s+)?([A-Za-z]{3,})\s+(\d{4})$/);
    if (labelMatch) {
      const monthIdx = this.monthNameToIndex[labelMatch[1].slice(0, 3).toLowerCase()];
      if (monthIdx) {
        return `${labelMatch[2]}-${monthIdx}`;
      }
    }
    return trimmed;
  }

  private createSessionId(): string {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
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

      this.adaptSingleBucketMultiSeriesChart(widget);
    });

    const responseChartType = String(
      this.response?.datasets?.chartType ?? this.response?.chartType ?? ''
    ).toUpperCase();

    if (responseChartType === 'MULTI_LINE_CHART' || responseChartType === 'LINE_CHART') {
      const primaryChart = widgets.find(w =>
        w && (w.type === 'LINE_CHART' || w.type === 'BAR_CHART' || w.type === 'AREA_CHART')
      );
      if (primaryChart) {
        primaryChart.type = responseChartType;
        if (!primaryChart.xAxis && typeof this.response?.datasets?.xAxis === 'string') {
          primaryChart.xAxis = this.response.datasets.xAxis;
        }
        if (
          responseChartType === 'MULTI_LINE_CHART' &&
          !primaryChart.seriesField &&
          typeof this.response?.datasets?.seriesDimension === 'string'
        ) {
          primaryChart.seriesField = this.response.datasets.seriesDimension;
        }
        this.adaptSingleBucketMultiSeriesChart(primaryChart);
      }
    }

    const hasChartWidget = widgets.some(w => w && this.isChartWidget(w));
    const intent = String(
      this.response?.datasets?.businessIntent ?? this.response?.intent ?? ''
    ).toUpperCase();
    const isContribution =
      intent.includes('CONTRIBUTION') ||
      intent.includes('SHARE') ||
      responseChartType === 'DONUT_CHART' ||
      responseChartType === 'PIE_CHART';

    if (!hasChartWidget && isContribution) {
      const tableData = Array.isArray(this.response?.datasets?.tableData)
        ? this.response.datasets.tableData
        : [];
      if (tableData.length > 1) {
        const keys = Object.keys(tableData[0] ?? {});
        const dimCol = keys.find(k => typeof tableData[0][k] === 'string');
        const numCol = keys.find(k => typeof tableData[0][k] === 'number' || Number.isFinite(Number(tableData[0][k])));
        if (dimCol && numCol) {
          const donutWidget: WidgetDefinition = {
            widgetId: `widget_${widgets.length + 1}`,
            type: responseChartType === 'PIE_CHART' ? 'PIE_CHART' : 'DONUT_CHART',
            title: 'Contribution Breakdown',
            dataSource: 'tableData',
            xAxis: dimCol,
            yAxis: [numCol],
            seriesField: null
          };
          widgets.unshift(donutWidget);
        }
      }
    }
  }

  private adaptSingleBucketMultiSeriesChart(widget: WidgetDefinition): void {
    if (!this.isChartWidget(widget)) {
      return;
    }

    const type = widget.type.toUpperCase();
    if (
      type !== 'MULTI_LINE_CHART' &&
      type !== 'LINE_CHART' &&
      type !== 'AREA_CHART'
    ) {
      return;
    }

    const dataset = this.getDataset(widget);
    if (dataset.length < 2) {
      return;
    }

    const xField = widget.xAxis ?? widget.xaxis;
    const seriesField =
      widget.seriesField ??
      (typeof this.response?.datasets?.seriesDimension === 'string'
        ? this.response.datasets.seriesDimension
        : null);

    if (!xField || !seriesField || xField === seriesField) {
      return;
    }

    const distinctX = new Set(
      dataset
        .map(row => row?.[xField])
        .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
        .map(v => String(v))
    );

    const distinctSeries = new Set(
      dataset
        .map(row => row?.[seriesField])
        .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
        .map(v => String(v))
    );

    if (distinctX.size === 1 && distinctSeries.size > 1) {
      widget.type = 'BAR_CHART';
      widget.xAxis = seriesField;
      widget.seriesField = null;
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

      if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
        const parsed = new Date(text);
        if (!Number.isNaN(parsed.getTime())) {
          return parsed.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          });
        }
      }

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