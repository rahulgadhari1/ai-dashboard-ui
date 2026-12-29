// src/app/services/echart-factory.service.ts
import { Injectable } from '@angular/core';
import * as echarts from 'echarts/core';

@Injectable({
  providedIn: 'root'
})
export class EChartFactoryService {

  private readonly palette = [
    '#2563eb', // Cobalt blue
    '#0ea5e9', // Sky
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#8b5cf6', // Violet
    '#ec4899', // Rose
    '#14b8a6', // Teal
    '#f97316'  // Orange
  ];

  private readonly axisTextColor = '#64748b';
  private readonly axisLineColor = '#cbd5e1';
  private readonly splitLineColor = '#eef2f6';

  build(widget: any, dataset: any[]): any {
    if (!Array.isArray(dataset) || !dataset.length) {
      return {};
    }

    const type = String(widget?.type ?? '').toUpperCase();

    switch (type) {
      case 'MULTI_LINE_CHART':
      case 'LINE_CHART':
        return this.cartesian(widget, dataset, 'line', false, false);

      case 'AREA_CHART':
        return this.cartesian(widget, dataset, 'line', true, false);

      case 'BAR_CHART':
        return this.cartesian(widget, dataset, 'bar', false, false);

      case 'STACKED_BAR':
        return this.cartesian(widget, dataset, 'bar', false, true);

      case 'PIE_CHART':
        return this.circular(widget, dataset, false);

      case 'DONUT_CHART':
        return this.circular(widget, dataset, true);

      case 'SCATTER_PLOT':
        return this.scatter(widget, dataset, false);

      case 'BUBBLE_CHART':
        return this.scatter(widget, dataset, true);

      case 'HEATMAP':
        return this.heatmap(widget, dataset);

      case 'TREEMAP':
        return this.treemap(widget, dataset);

      case 'FUNNEL_CHART':
        return this.funnel(widget, dataset);

      case 'WATERFALL_CHART':
        return this.waterfall(widget, dataset);

      default:
        console.warn('Unsupported chart type:', type);
        return {};
    }
  }

  private cartesian(
    widget: any,
    data: any[],
    type: 'line' | 'bar',
    area: boolean,
    stacked: boolean
  ): any {
    const xField = this.dimension(widget, data);
    const measures = this.measures(widget, data).filter(m => m !== xField);

    if (!xField || !measures.length) {
      return {};
    }

    const seriesField = this.seriesField(widget, data, xField, measures);

    const categories = [
      ...new Set(data.map(row => String(row[xField] ?? '')))
    ];

    const groups: (string | null)[] = seriesField
      ? [...new Set(data.map(row => String(row[seriesField] ?? '')))]
      : [null];

    const series: any[] = [];
    let colorIdx = 0;

    groups.forEach(group => {
      measures.forEach((measure, index) => {
        const values = new Map<string, number>();

        data.forEach(row => {
          if (group !== null && String(row[seriesField!] ?? '') !== group) {
            return;
          }
          const category = String(row[xField] ?? '');
          const value = this.numeric(row[measure]);
          if (value === null) {
            return;
          }
          values.set(category, (values.get(category) ?? 0) + value);
        });

        const formattedGroup = group === null ? null : this.formatLabel(group);
        const name =
          formattedGroup === null
            ? this.pretty(measure)
            : measures.length === 1
              ? formattedGroup
              : `${formattedGroup} - ${this.pretty(measure)}`;

        const color = this.palette[colorIdx % this.palette.length];
        colorIdx++;

        const item: any = {
          name,
          type,
          yAxisIndex: index,
          itemStyle: {
            color
          },
          data: categories.map(category => values.get(category) ?? null)
        };

        if (type === 'line') {
          item.smooth = 0.35;
          item.showSymbol = groups.length > 1 || categories.length <= 8;
          item.symbol = 'circle';
          item.symbolSize = categories.length <= 1 ? 11 : 6;
          item.lineStyle = {
            width: 2.75,
            color,
            shadowColor: 'rgba(15, 23, 42, 0.08)',
            shadowBlur: 8,
            shadowOffsetY: 4
          };

          if (area) {
            item.areaStyle = {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: this.hexToRgba(color, 0.28) },
                { offset: 1, color: this.hexToRgba(color, 0.01) }
              ])
            };
          }

          if (series.length === 0 && categories.length >= 3) {
            item.markLine = {
              silent: true,
              symbol: 'none',
              lineStyle: {
                type: 'dashed',
                color: '#94a3b8',
                width: 1.25
              },
              label: {
                formatter: 'Avg',
                color: '#64748b',
                fontSize: 11
              },
              data: [{ type: 'average' }]
            };
          }
        }

        if (type === 'bar') {
          item.barMaxWidth = categories.length <= 1 ? 64 : 40;
          item.itemStyle = {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color },
              { offset: 1, color: this.hexToRgba(color, 0.78) }
            ]),
            borderRadius: stacked ? [0, 0, 0, 0] : [8, 8, 0, 0]
          };
          item.emphasis = {
            itemStyle: {
              shadowBlur: 12,
              shadowColor: 'rgba(15, 23, 42, 0.14)'
            }
          };

          if (stacked) {
            item.stack = `measure_${index}`;
          }
        }

        series.push(item);
      });
    });

    if (type === 'bar' && stacked && series.length > 0) {
      series[series.length - 1].itemStyle = {
        ...series[series.length - 1].itemStyle,
        borderRadius: [8, 8, 0, 0]
      };
    }

    return {
      color: this.palette,
      animationDuration: 550,
      animationEasing: 'cubicOut',

      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        padding: [10, 14],
        textStyle: {
          color: '#0f172a',
          fontSize: 12.5,
          fontFamily: 'Inter, sans-serif'
        },
        extraCssText: 'box-shadow: 0 10px 25px rgba(15, 23, 42, 0.10); border-radius: 10px;',
        axisPointer: {
          type: type === 'bar' ? 'shadow' : 'line',
          shadowStyle: {
            color: 'rgba(37, 99, 235, 0.06)'
          },
          lineStyle: {
            color: '#94a3b8',
            type: 'dashed'
          }
        }
      },

      legend: {
        type: 'scroll',
        top: 6,
        icon: 'roundRect',
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 16,
        textStyle: {
          color: '#475569',
          fontSize: 12,
          fontWeight: 500
        }
      },

      grid: {
        top: 68,
        left: 24,
        right: measures.length > 1 ? 68 : 24,
        bottom: 86,
        containLabel: true
      },

      dataZoom: [
        { type: 'inside' },
        {
          type: 'slider',
          bottom: 12,
          height: 22,
          borderColor: '#e2e8f0',
          backgroundColor: '#f8fafc',
          fillerColor: 'rgba(37, 99, 235, 0.12)',
          handleStyle: {
            color: '#2563eb',
            borderColor: '#ffffff'
          },
          textStyle: {
            color: '#64748b',
            fontSize: 11
          }
        }
      ],

      xAxis: {
        type: 'category',
        data: categories.map(v => this.formatLabel(v)),
        axisLine: { lineStyle: { color: this.axisLineColor } },
        axisTick: { show: false },
        axisLabel: {
          color: this.axisTextColor,
          fontSize: 11.5,
          hideOverlap: true,
          margin: 12
        }
      },

      yAxis: measures.map((measure, index) => ({
        type: 'value',
        name: this.pretty(measure),
        nameTextStyle: {
          color: '#64748b',
          fontSize: 11.5,
          fontWeight: 600,
          padding: [0, 0, 6, 0]
        },
        position: index === 0 ? 'left' : 'right',
        offset: index > 1 ? (index - 1) * 65 : 0,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: {
          lineStyle: {
            color: this.splitLineColor,
            type: 'dashed'
          }
        },
        axisLabel: {
          color: this.axisTextColor,
          fontSize: 11.5,
          formatter: (val: number) => this.compactNumber(val)
        }
      })),

      series
    };
  }

  private circular(widget: any, data: any[], donut: boolean): any {
    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];

    if (!dimension || !measure) {
      return {};
    }

    const grouped = this.aggregate(data, dimension, measure);
    const entries = [...grouped.entries()].map(([name, value], idx) => ({
      name: this.formatLabel(name),
      value,
      itemStyle: {
        color: this.palette[idx % this.palette.length]
      }
    }));

    const total = entries.reduce((sum, item) => sum + item.value, 0);

    return {
      color: this.palette,
      animationDuration: 550,

      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: {
          color: '#0f172a',
          fontSize: 12.5
        },
        extraCssText: 'box-shadow: 0 10px 25px rgba(15, 23, 42, 0.10); border-radius: 10px;',
        formatter: (params: any) =>
          `<strong>${this.escapeHtml(params.name)}</strong><br/>` +
          `${this.escapeHtml(this.pretty(measure))}: <b>${this.formatNumber(params.value)}</b> (${params.percent}%)`
      },

      legend: {
        type: 'scroll',
        bottom: 4,
        icon: 'circle',
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 14,
        textStyle: {
          color: '#475569',
          fontSize: 12
        }
      },

      title: donut
        ? {
            text: this.compactNumber(total),
            subtext: 'Total',
            left: 'center',
            top: '40%',
            textStyle: {
              fontSize: 22,
              fontWeight: 700,
              color: '#0f172a'
            },
            subtextStyle: {
              fontSize: 11.5,
              color: '#64748b'
            },
            itemGap: 2
          }
        : undefined,

      series: [
        {
          name: this.pretty(measure),
          type: 'pie',
          radius: donut ? ['52%', '76%'] : '74%',
          center: ['50%', '46%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#ffffff',
            borderWidth: 2.5
          },
          label: {
            show: true,
            color: '#334155',
            fontSize: 11.5,
            formatter: '{b}: {d}%'
          },
          labelLine: {
            lineStyle: { color: '#cbd5e1' }
          },
          emphasis: {
            scale: true,
            scaleSize: 5
          },
          data: entries
        }
      ]
    };
  }

  private scatter(widget: any, data: any[], bubble: boolean): any {
    const numericFields = this.numericFields(data)
      .filter(field => !this.isClassificationField(field));

    const xField = numericFields.includes(widget?.xAxis)
      ? widget.xAxis
      : numericFields[0];

    const configuredY = Array.isArray(widget?.yAxis) ? widget.yAxis : [];
    const yField =
      configuredY.find((field: string) => numericFields.includes(field) && field !== xField) ??
      numericFields.find(field => field !== xField);

    const sizeField = bubble
      ? configuredY.find((field: string) =>
          numericFields.includes(field) && field !== xField && field !== yField
        ) ?? numericFields.find(field => field !== xField && field !== yField)
      : null;

    if (!xField || !yField || (bubble && !sizeField)) {
      return {};
    }

    const flagField = this.detectFlagField(data);
    const dimensionFields = this.dimensionFields(data).filter(field => field !== flagField);

    const points = data
      .map(row => {
        const x = this.numeric(row[xField]);
        const y = this.numeric(row[yField]);
        const size = sizeField ? this.numeric(row[sizeField]) : null;
        if (x === null || y === null || (bubble && size === null)) {
          return null;
        }
        const opportunity = flagField ? this.isOpportunity(row[flagField]) : false;
        const nameField = dimensionFields.find(field => field.toLowerCase().includes('name'));
        const name = nameField ? String(row[nameField] ?? '') : '';
        return {
          name,
          value: bubble ? [x, y, size] : [x, y],
          opportunity,
          row
        };
      })
      .filter((point): point is any => point !== null);

    const maxSize = bubble
      ? Math.max(1, ...points.map(point => Math.abs(point.value[2] ?? 0)))
      : 1;

    const normalPoints = points.filter(point => !point.opportunity);
    const opportunityPoints = points.filter(point => point.opportunity);

    const createSeries = (name: string, seriesData: any[], color: string): any => ({
      name,
      type: 'scatter',
      data: seriesData,
      itemStyle: {
        color,
        opacity: 0.85,
        borderColor: '#ffffff',
        borderWidth: 1.5
      },
      emphasis: {
        focus: 'series',
        scale: true
      },
      symbolSize: bubble
        ? (value: number[]) => 9 + 40 * Math.sqrt(Math.abs(value[2] ?? 0) / maxSize)
        : 12
    });

    const series: any[] = [];
    if (normalPoints.length) {
      series.push(createSeries('Baseline', normalPoints, '#2563eb'));
    }
    if (opportunityPoints.length) {
      series.push(createSeries('Highlight', opportunityPoints, '#ef4444'));
    }

    return {
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 },
        extraCssText: 'box-shadow: 0 10px 25px rgba(15, 23, 42, 0.10); border-radius: 10px;',
        formatter: (params: any) => {
          const point = params.data;
          if (!point) return '';
          const row = point.row ?? {};
          const details = dimensionFields
            .filter(field => row[field] !== null && row[field] !== undefined)
            .slice(0, 3)
            .map(field =>
              `<div>${this.escapeHtml(this.pretty(field))}: ${this.escapeHtml(this.formatLabel(row[field]))}</div>`
            )
            .join('');
          const status = point.opportunity ? 'Highlight' : 'Baseline';
          return `
            <div style="min-width:180px">
              <strong>${this.escapeHtml(point.name || status)}</strong>
              ${details}
              <div>${this.escapeHtml(this.pretty(xField))}: ${this.numeric(row[xField]) ?? ''}</div>
              <div>${this.escapeHtml(this.pretty(yField))}: ${this.numeric(row[yField]) ?? ''}</div>
              <div>Status: ${status}</div>
            </div>
          `;
        }
      },
      legend: {
        show: !!flagField,
        top: 6,
        textStyle: { color: '#475569', fontSize: 12 }
      },
      grid: { left: 24, right: 32, top: 60, bottom: 32, containLabel: true },
      xAxis: {
        type: 'value',
        name: this.pretty(xField),
        nameTextStyle: { color: '#64748b', fontSize: 11.5 },
        splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } },
        axisLabel: { color: this.axisTextColor }
      },
      yAxis: {
        type: 'value',
        name: this.pretty(yField),
        nameTextStyle: { color: '#64748b', fontSize: 11.5 },
        splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } },
        axisLabel: { color: this.axisTextColor }
      },
      series
    };
  }

  private heatmap(widget: any, data: any[]): any {
    const xField = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];
    const dimensionFields = this.dimensionFields(data);
    const yField =
      widget?.seriesField && dimensionFields.includes(widget.seriesField) && widget.seriesField !== xField
        ? widget.seriesField
        : dimensionFields.find(f => f !== xField);

    if (!xField || !yField || !measure) {
      return {};
    }

    const xs = [...new Set(data.map(row => String(row[xField] ?? '')))];
    const ys = [...new Set(data.map(row => String(row[yField] ?? '')))];
    const grouped = new Map<string, number>();

    data.forEach(row => {
      const x = xs.indexOf(String(row[xField] ?? ''));
      const y = ys.indexOf(String(row[yField] ?? ''));
      const value = this.numeric(row[measure]);
      if (value === null) return;
      const key = `${x}:${y}`;
      grouped.set(key, (grouped.get(key) ?? 0) + value);
    });

    const points = [...grouped.entries()].map(([key, value]) => {
      const [x, y] = key.split(':').map(Number);
      return [x, y, value];
    });
    const values = points.map(point => point[2]);

    return {
      tooltip: {
        position: 'top',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 }
      },
      grid: { top: 28, bottom: 88, left: 24, right: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: xs.map(v => this.formatLabel(v)),
        axisLabel: { color: this.axisTextColor, fontSize: 11.5 }
      },
      yAxis: {
        type: 'category',
        data: ys.map(v => this.formatLabel(v)),
        axisLabel: { color: this.axisTextColor, fontSize: 11.5 }
      },
      visualMap: {
        min: Math.min(0, ...values),
        max: Math.max(1, ...values),
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 6,
        inRange: {
          color: ['#eff6ff', '#93c5fd', '#2563eb', '#1e3a8a']
        },
        textStyle: { color: '#64748b', fontSize: 11 }
      },
      series: [{
        type: 'heatmap',
        data: points,
        itemStyle: {
          borderRadius: 4,
          borderColor: '#ffffff',
          borderWidth: 2
        }
      }]
    };
  }

  private treemap(widget: any, data: any[]): any {
    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];
    if (!dimension || !measure) return {};

    const grouped = this.aggregate(data, dimension, measure);
    return {
      color: this.palette,
      tooltip: {
        trigger: 'item',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 }
      },
      series: [{
        type: 'treemap',
        roam: false,
        breadcrumb: { show: false },
        itemStyle: {
          borderColor: '#ffffff',
          borderWidth: 3,
          gapWidth: 2,
          borderRadius: 6
        },
        label: {
          show: true,
          color: '#ffffff',
          fontWeight: 600
        },
        data: [...grouped.entries()]
          .filter(([, value]) => value >= 0)
          .map(([name, value], idx) => ({
            name: this.formatLabel(name),
            value,
            itemStyle: { color: this.palette[idx % this.palette.length] }
          }))
      }]
    };
  }

  private funnel(widget: any, data: any[]): any {
    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];
    if (!dimension || !measure) return {};

    const stages = data
      .map((row, idx) => ({
        name: this.formatLabel(row[dimension]),
        value: this.numeric(row[measure]),
        itemStyle: { color: this.palette[idx % this.palette.length] }
      }))
      .filter(stage => stage.value !== null && stage.value >= 0);

    const max = Math.max(1, ...stages.map(stage => stage.value ?? 0));

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: '{b}: <b>{c}</b>'
      },
      series: [{
        type: 'funnel',
        left: '12%',
        width: '76%',
        top: 20,
        bottom: 24,
        min: 0,
        max,
        sort: 'none',
        gap: 4,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#ffffff',
          borderWidth: 1
        },
        label: {
          show: true,
          position: 'inside',
          color: '#ffffff',
          fontWeight: 600
        },
        data: stages
      }]
    };
  }

  private waterfall(widget: any, data: any[]): any {
    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];
    if (!dimension || !measure) return {};

    const labels = data.map(row => this.formatLabel(row[dimension]));
    const changes = data.map(row => this.numeric(row[measure]) ?? 0);

    const offsets: number[] = [];
    const increases: (number | null)[] = [];
    const decreases: (number | null)[] = [];

    let running = 0;
    changes.forEach(change => {
      const next = running + change;
      offsets.push(Math.min(running, next));
      increases.push(change >= 0 ? change : null);
      decreases.push(change < 0 ? Math.abs(change) : null);
      running = next;
    });

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 },
        axisPointer: { type: 'shadow' }
      },
      legend: {
        top: 6,
        data: ['Increase', 'Decrease'],
        textStyle: { color: '#475569', fontSize: 12 }
      },
      grid: { top: 56, left: 24, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: this.axisLineColor } },
        axisLabel: { color: this.axisTextColor }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } },
        axisLabel: { color: this.axisTextColor, formatter: (v: number) => this.compactNumber(v) }
      },
      series: [
        {
          name: 'Offset',
          type: 'bar',
          stack: 'waterfall',
          silent: true,
          itemStyle: { color: 'transparent' },
          data: offsets
        },
        {
          name: 'Increase',
          type: 'bar',
          stack: 'waterfall',
          itemStyle: { color: '#10b981', borderRadius: [6, 6, 0, 0] },
          data: increases
        },
        {
          name: 'Decrease',
          type: 'bar',
          stack: 'waterfall',
          itemStyle: { color: '#ef4444', borderRadius: [6, 6, 0, 0] },
          data: decreases
        }
      ]
    };
  }

  // =====================================================
  // HELPERS (Unchanged contract)
  // =====================================================

  private isClassificationField(field: string): boolean {
    const name = field.toLowerCase();
    return (
      name === 'id' ||
      name.endsWith('_id') ||
      name.endsWith('_rank') ||
      name.includes('quartile') ||
      name.includes('percentile') ||
      name.endsWith('_half') ||
      name.endsWith('_bucket') ||
      name.endsWith('_decile') ||
      name.endsWith('_quintile')
    );
  }

  private detectFlagField(data: any[]): string | null {
    if (!data.length) return null;
    const fields = Object.keys(data[0]);
    const candidates = fields.filter(field => {
      const name = field.toLowerCase();
      return (
        name.includes('flag') ||
        name.includes('opportunity') ||
        name.includes('indicator') ||
        name.startsWith('is_')
      );
    });
    return candidates[0] ?? null;
  }

  private isOpportunity(value: any): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value === 1;
    if (typeof value !== 'string') return false;
    const normalized = value.trim().toLowerCase();
    return (
      normalized === 'true' ||
      normalized === 'yes' ||
      normalized === '1' ||
      normalized === 'opportunity' ||
      normalized.startsWith('top quartile')
    );
  }

  private dimension(widget: any, data: any[]): string | null {
    const keys = Object.keys(data[0]);
    const configured = widget?.xAxis ?? widget?.xaxis;
    if (typeof configured === 'string' && keys.includes(configured)) {
      return configured;
    }
    return this.dimensionFields(data)[0] ?? null;
  }

  private measures(widget: any, data: any[]): string[] {
    const keys = Object.keys(data[0]);
    const configured = widget?.yAxis ?? widget?.yaxis;
    if (Array.isArray(configured)) {
      const valid = configured.filter((field: any) => typeof field === 'string' && keys.includes(field));
      if (valid.length) return [...new Set(valid)] as string[];
    }
    if (typeof configured === 'string' && keys.includes(configured)) {
      return [configured];
    }
    return this.prioritizePrimaryMeasures(this.numericFields(data));
  }

  private prioritizePrimaryMeasures(fields: string[]): string[] {
    if (fields.length <= 1) return fields;
    const score = (field: string): number => {
      const lower = field.toLowerCase();
      if (lower.includes('amount') || lower.includes('revenue') || lower.includes('sales') || lower.includes('value')) {
        return 0;
      }
      if (lower.includes('rate') || lower.includes('pct') || lower.includes('ratio')) {
        return 2;
      }
      return 1;
    };
    return [...fields].sort((a, b) => score(a) - score(b));
  }

  private seriesField(widget: any, data: any[], xField: string, measures: string[]): string | null {
    const configured = widget?.seriesField;
    if (
      typeof configured === 'string' &&
      Object.keys(data[0]).includes(configured) &&
      configured !== xField &&
      !measures.includes(configured)
    ) {
      return configured;
    }
    return this.dimensionFields(data).find(field => field !== xField && !measures.includes(field)) ?? null;
  }

  private numericFields(data: any[]): string[] {
    return Object.keys(data[0]).filter(field => data.some(row => typeof row[field] === 'number'));
  }

  private dimensionFields(data: any[]): string[] {
    return Object.keys(data[0]).filter(
      field => data.some(row => typeof row[field] === 'string' && !this.isNumericString(row[field]))
    );
  }

  private aggregate(data: any[], dimension: string, measure: string): Map<string, number> {
    const grouped = new Map<string, number>();
    data.forEach(row => {
      const name = String(row[dimension] ?? '');
      const value = this.numeric(row[measure]);
      if (value === null) return;
      grouped.set(name, (grouped.get(name) ?? 0) + value);
    });
    return grouped;
  }

  private numeric(value: any): number | null {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  private compactNumber(value: number): string {
    if (!Number.isFinite(value)) return '';
    return new Intl.NumberFormat('en-IN', {
      notation: 'compact',
      maximumFractionDigits: 1
    }).format(value);
  }

  private formatNumber(value: number): string {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
  }

  private formatLabel(value: any): string {
    if (value === null || value === undefined) return '';
    const text = String(value).trim();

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
    if (!match) return text;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return text;
    }

    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }

  private pretty(field: string): string {
    return field.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  private isNumericString(value: any): boolean {
    return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}