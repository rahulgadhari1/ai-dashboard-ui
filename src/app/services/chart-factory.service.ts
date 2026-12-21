import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ChartFactoryService {

  build(widget: any, data: any[]): any {

    if (!Array.isArray(data) || data.length === 0) {
      return {};
    }

    switch (widget?.type?.toUpperCase()) {

      case 'LINE_CHART':
        return this.buildLine(widget, data);

      case 'AREA_CHART':
        return this.buildArea(widget, data);

      case 'BAR_CHART':
        return this.buildBar(widget, data);

      case 'STACKED_BAR':
        return this.buildStackedBar(widget, data);

      case 'PIE_CHART':
        return this.buildPie(widget, data);

      case 'DONUT_CHART':
        return this.buildDonut(widget, data);

      default:
        console.warn(
          'Unsupported chart type:',
          widget?.type
        );
        return {};
    }
  }

  // =====================================================
  // LINE CHART
  // =====================================================

  private buildLine(widget: any, data: any[]): any {

    return this.buildCartesian(
      widget,
      data,
      'line',
      false,
      false
    );
  }

  // =====================================================
  // AREA CHART
  // =====================================================

  private buildArea(widget: any, data: any[]): any {

    return this.buildCartesian(
      widget,
      data,
      'line',
      true,
      false
    );
  }

  // =====================================================
  // GROUPED BAR CHART
  // =====================================================

  private buildBar(widget: any, data: any[]): any {

    return this.buildCartesian(
      widget,
      data,
      'bar',
      false,
      false
    );
  }

  // =====================================================
  // STACKED BAR CHART
  // =====================================================

  private buildStackedBar(
    widget: any,
    data: any[]
  ): any {

    return this.buildCartesian(
      widget,
      data,
      'bar',
      false,
      true
    );
  }

  // =====================================================
  // GENERIC CARTESIAN CHART BUILDER
  // =====================================================

  private buildCartesian(
    widget: any,
    data: any[],
    chartType: 'line' | 'bar',
    area: boolean,
    stacked: boolean
  ): any {

    const keys = Object.keys(data[0]);

    const xField = this.resolveDimension(
      widget,
      data
    );

    const measures = this.resolveMeasures(
      widget,
      data
    );

    if (!xField || measures.length === 0) {
      return {};
    }

    const seriesField = this.resolveSeriesField(
      widget,
      keys,
      xField,
      measures
    );

    const categories = [
      ...new Set(
        data.map(row => String(row[xField] ?? ''))
      )
    ];

    const groups: (string | null)[] = seriesField
      ? [
          ...new Set(
            data.map(row =>
              String(row[seriesField] ?? '')
            )
          )
        ]
      : [null];

    const series: any[] = [];

    groups.forEach(group => {

      measures.forEach((measure, measureIndex) => {

        const values = new Map<string, number>();

        data.forEach(row => {

          if (
            group !== null &&
            String(row[seriesField!] ?? '') !== group
          ) {
            return;
          }

          const category = String(row[xField] ?? '');

          const raw = row[measure];

          if (
            raw === null ||
            raw === undefined ||
            raw === ''
          ) {
            return;
          }

          const value = Number(raw);

          if (!Number.isFinite(value)) {
            return;
          }

          values.set(
            category,
            (values.get(category) ?? 0) + value
          );
        });

        const name = group === null
          ? this.prettyName(measure)
          : measures.length === 1
            ? group
            : `${group} - ${this.prettyName(measure)}`;

        const item: any = {

          name,

          type: chartType,

          data: categories.map(category =>
            values.get(category) ?? null
          ),

          yAxisIndex: measureIndex,

          emphasis: {
            focus: 'series'
          }
        };

        if (chartType === 'line') {

          item.smooth = true;

          item.showSymbol = false;

          item.lineStyle = {
            width: 3
          };

          if (area) {
            item.areaStyle = {
              opacity: 0.2
            };
          }
        }

        if (chartType === 'bar') {

          item.barMaxWidth = 36;

          if (stacked) {
            item.stack = `measure_${measureIndex}`;
          }
        }

        series.push(item);
      });
    });

    const yAxes = measures.map(
      (measure, index) => ({

        type: 'value',

        name: this.prettyName(measure),

        position: index === 0 ? 'left' : 'right',

        offset: index > 1
          ? (index - 1) * 65
          : 0,

        axisLabel: {
          formatter: (value: number) =>
            this.formatNumber(value)
        }
      })
    );

    return {

      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: chartType === 'bar'
            ? 'shadow'
            : 'line'
        }
      },

      legend: {
        type: 'scroll',
        top: 10
      },

      grid: {
        top: 75,
        left: 75,
        right: measures.length > 1
          ? 85 + Math.max(0, measures.length - 2) * 65
          : 35,
        bottom: 90,
        containLabel: true
      },

      dataZoom: [
        {
          type: 'inside'
        },
        {
          type: 'slider',
          bottom: 15
        }
      ],

      xAxis: {
        type: 'category',

        data: categories.map(value =>
          this.formatLabel(value)
        ),

        axisLabel: {
          interval: 0,
          hideOverlap: true
        }
      },

      yAxis: yAxes,

      series
    };
  }

  // =====================================================
  // PIE CHART
  // =====================================================

  private buildPie(widget: any, data: any[]): any {

    return this.buildCircular(
      widget,
      data,
      false
    );
  }

  // =====================================================
  // DONUT CHART
  // =====================================================

  private buildDonut(widget: any, data: any[]): any {

    return this.buildCircular(
      widget,
      data,
      true
    );
  }

  // =====================================================
  // GENERIC CIRCULAR CHART BUILDER
  // =====================================================

  private buildCircular(
    widget: any,
    data: any[],
    donut: boolean
  ): any {

    const dimension = this.resolveDimension(
      widget,
      data
    );

    const measures = this.resolveMeasures(
      widget,
      data
    );

    if (!dimension || !measures.length) {
      return {};
    }

    const measure = measures[0];

    const grouped = new Map<string, number>();

    data.forEach(row => {

      const category = String(
        row[dimension] ?? ''
      );

      const raw = row[measure];

      if (
        raw === null ||
        raw === undefined ||
        raw === ''
      ) {
        return;
      }

      const value = Number(raw);

      if (!Number.isFinite(value)) {
        return;
      }

      grouped.set(
        category,
        (grouped.get(category) ?? 0) + value
      );
    });

    const chartData = Array.from(
      grouped.entries()
    ).map(([name, value]) => ({
      name,
      value
    }));

    return {

      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },

      legend: {
        type: 'scroll',
        bottom: 0
      },

      series: [
        {
          name: this.prettyName(measure),

          type: 'pie',

          radius: donut
            ? ['45%', '72%']
            : '70%',

          center: ['50%', '45%'],

          avoidLabelOverlap: true,

          label: {
            show: true,
            formatter: '{b}: {d}%'
          },

          emphasis: {
            scale: true
          },

          data: chartData
        }
      ]
    };
  }

  // =====================================================
  // DIMENSION RESOLUTION
  // =====================================================

  private resolveDimension(
    widget: any,
    data: any[]
  ): string | null {

    if (!data.length) {
      return null;
    }

    const keys = Object.keys(data[0]);

    const configured =
      widget?.xAxis ?? widget?.xaxis;

    if (
      typeof configured === 'string' &&
      keys.includes(configured)
    ) {
      return configured;
    }

    const nonNumeric = keys.find(key =>
      data.some(row =>
        typeof row[key] === 'string' &&
        !this.isNumericString(row[key])
      )
    );

    return nonNumeric ?? keys[0] ?? null;
  }

  // =====================================================
  // MEASURE RESOLUTION
  // =====================================================

  private resolveMeasures(
    widget: any,
    data: any[]
  ): string[] {

    if (!data.length) {
      return [];
    }

    const keys = Object.keys(data[0]);

    const configured =
      widget?.yAxis ?? widget?.yaxis;

    if (Array.isArray(configured)) {

      const valid = configured.filter(
        (key: any) =>
          typeof key === 'string' &&
          keys.includes(key)
      );

      if (valid.length) {
        return [...new Set(valid)] as string[];
      }
    }

    if (
      typeof configured === 'string' &&
      keys.includes(configured)
    ) {
      return [configured];
    }

    const numeric = keys.filter(key =>
      data.some(row =>
        typeof row[key] === 'number'
      )
    );

    return numeric;
  }

  // =====================================================
  // SERIES FIELD RESOLUTION
  // =====================================================

  private resolveSeriesField(
    widget: any,
    keys: string[],
    xField: string,
    measures: string[]
  ): string | null {

    const configured = widget?.seriesField;

    if (
      typeof configured !== 'string' ||
      !keys.includes(configured) ||
      configured === xField ||
      measures.includes(configured)
    ) {
      return null;
    }

    return configured;
  }

  // =====================================================
  // FORMATTERS
  // =====================================================

  private formatLabel(value: any): string {

    if (value === null || value === undefined) {
      return '';
    }

    if (typeof value === 'number') {
      return String(value);
    }

    const text = String(value);

    const match = text.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/
    );

    if (!match) {
      return text;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const date = new Date(
      Date.UTC(year, month - 1, day)
    );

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

  private formatNumber(value: number): string {

    return new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 2
    }).format(value);
  }

  private prettyName(value: string): string {

    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, character =>
        character.toUpperCase()
      );
  }

  private isNumericString(value: any): boolean {

    return (
      typeof value === 'string' &&
      value.trim() !== '' &&
      Number.isFinite(Number(value))
    );
  }
}