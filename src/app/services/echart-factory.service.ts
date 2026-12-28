import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class EChartFactoryService {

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
    const measures = this.measures(widget, data)
      .filter(m => m !== xField);

    if (!xField || !measures.length) {
      return {};
    }

    const seriesField = this.seriesField(
      widget, data, xField, measures
    );

    const categories = [
      ...new Set(data.map(row => String(row[xField] ?? '')))
    ];

    const groups: (string | null)[] = seriesField
      ? [...new Set(
          data.map(row => String(row[seriesField] ?? ''))
        )]
      : [null];

    const series: any[] = [];

    groups.forEach(group => {

      measures.forEach((measure, index) => {

        const values = new Map<string, number>();

        data.forEach(row => {

          if (
            group !== null &&
            String(row[seriesField!] ?? '') !== group
          ) {
            return;
          }

          const category = String(row[xField] ?? '');
          const value = this.numeric(row[measure]);

          if (value === null) {
            return;
          }

          values.set(
            category,
            (values.get(category) ?? 0) + value
          );
        });

        const formattedGroup = group === null ? null : this.formatLabel(group);
        const item: any = {
          name: formattedGroup === null
            ? this.pretty(measure)
            : measures.length === 1
              ? formattedGroup
              : `${formattedGroup} - ${this.pretty(measure)}`,

          type,

          yAxisIndex: index,

          data: categories.map(category =>
            values.get(category) ?? null
          )
        };

        if (type === 'line') {
          item.smooth = true;
          item.showSymbol = groups.length > 1 || categories.length <= 1;
          if (categories.length <= 1) {
            item.symbolSize = 10;
          }

          if (area) {
            item.areaStyle = { opacity: 0.2 };
          }
        }

        if (type === 'bar') {
          item.barMaxWidth = categories.length <= 1 ? 64 : 36;

          if (stacked) {
            item.stack = `measure_${index}`;
          }
        }

        series.push(item);
      });
    });

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: type === 'bar' ? 'shadow' : 'line'
        }
      },

      legend: {
        type: 'scroll',
        top: 10
      },

      grid: {
        top: 80,
        left: 75,
        right: measures.length > 1 ? 95 : 35,
        bottom: 90,
        containLabel: true
      },

      dataZoom: [
        { type: 'inside' },
        { type: 'slider', bottom: 15 }
      ],

      xAxis: {
        type: 'category',
        data: categories.map(v => this.formatLabel(v)),
        axisLabel: {
          hideOverlap: true
        }
      },

      yAxis: measures.map((measure, index) => ({
        type: 'value',
        name: this.pretty(measure),
        position: index === 0 ? 'left' : 'right',
        offset: index > 1 ? (index - 1) * 65 : 0
      })),

      series
    };
  }

  private circular(
    widget: any,
    data: any[],
    donut: boolean
  ): any {

    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];

    if (!dimension || !measure) {
      return {};
    }

    const grouped = this.aggregate(
      data, dimension, measure
    );

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },

      legend: {
        type: 'scroll',
        bottom: 0
      },

      series: [{
        type: 'pie',
        radius: donut ? ['45%', '72%'] : '70%',
        center: ['50%', '45%'],
        data: [...grouped.entries()].map(
          ([name, value]) => ({ name: this.formatLabel(name), value })
        )
      }]
    };
  }

  private scatter(
    widget: any,
    data: any[],
    bubble: boolean
  ): any {

    const numericFields = this.numericFields(data)
      .filter(field => !this.isClassificationField(field));

    const xField =
      numericFields.includes(widget?.xAxis)
        ? widget.xAxis
        : numericFields[0];

    const configuredY = Array.isArray(widget?.yAxis)
      ? widget.yAxis
      : [];

    const yField =
      configuredY.find((field: string) =>
        numericFields.includes(field) &&
        field !== xField
      ) ??
      numericFields.find(field => field !== xField);

    const sizeField = bubble
      ? configuredY.find((field: string) =>
          numericFields.includes(field) &&
          field !== xField &&
          field !== yField
        ) ??
        numericFields.find(field =>
          field !== xField &&
          field !== yField
        )
      : null;

    if (!xField || !yField || (bubble && !sizeField)) {
      return {};
    }

    const flagField = this.detectFlagField(data);

    const dimensionFields = this.dimensionFields(data)
      .filter(field => field !== flagField);

    const points = data
      .map(row => {

        const x = this.numeric(row[xField]);
        const y = this.numeric(row[yField]);

        const size = sizeField
          ? this.numeric(row[sizeField])
          : null;

        if (
          x === null ||
          y === null ||
          (bubble && size === null)
        ) {
          return null;
        }

        const opportunity = flagField
          ? this.isOpportunity(row[flagField])
          : false;

        const nameField = dimensionFields.find(field =>
          field.toLowerCase().includes('name')
        );

        const name = nameField
          ? String(row[nameField] ?? '')
          : '';

        return {
          name,

          value: bubble
            ? [x, y, size]
            : [x, y],

          opportunity,

          row
        };
      })
      .filter((point): point is any => point !== null);

    const maxSize = bubble
      ? Math.max(
          1,
          ...points.map(point =>
            Math.abs(point.value[2] ?? 0)
          )
        )
      : 1;

    const normalPoints = points.filter(
      point => !point.opportunity
    );

    const opportunityPoints = points.filter(
      point => point.opportunity
    );

    const createSeries = (
      name: string,
      seriesData: any[],
      color: string
    ): any => ({
      name,
      type: 'scatter',

      data: seriesData,

      itemStyle: {
        color,
        opacity: 0.8
      },

      emphasis: {
        focus: 'series',
        scale: true
      },

      symbolSize: bubble
        ? (value: number[]) =>
            8 + 42 * Math.sqrt(
              Math.abs(value[2] ?? 0) / maxSize
            )
        : 12
    });

    const series: any[] = [];

    if (normalPoints.length) {
      series.push(
        createSeries(
          'Baseline',
          normalPoints,
          '#5470C6'
        )
      );
    }

    if (opportunityPoints.length) {
      series.push(
        createSeries(
          'Highlight',
          opportunityPoints,
          '#EE6666'
        )
      );
    }

    return {

      tooltip: {
        trigger: 'item',

        formatter: (params: any) => {

          const point = params.data;

          if (!point) {
            return '';
          }

          const row = point.row ?? {};

          const details = dimensionFields
            .filter(field =>
              row[field] !== null &&
              row[field] !== undefined
            )
            .slice(0, 3)
            .map(field =>
              `<div>
                ${this.escapeHtml(this.pretty(field))}:
                ${this.escapeHtml(this.formatLabel(row[field]))}
              </div>`
            )
            .join('');

          const status = point.opportunity
            ? 'Highlight'
            : 'Baseline';

          return `
            <div style="min-width:180px">

              <strong>
                ${this.escapeHtml(point.name || status)}
              </strong>

              ${details}

              <div>
                ${this.escapeHtml(this.pretty(xField))}:
                ${this.numeric(row[xField]) ?? ''}
              </div>

              <div>
                ${this.escapeHtml(this.pretty(yField))}:
                ${this.numeric(row[yField]) ?? ''}
              </div>

              <div>
                Status: ${status}
              </div>

            </div>
          `;
        }
      },

      legend: {
        show: !!flagField,
        top: 5
      },

      grid: {
        left: 75,
        right: 40,
        top: 65,
        bottom: 65,
        containLabel: true
      },

      xAxis: {
        type: 'value',
        name: this.pretty(xField)
      },

      yAxis: {
        type: 'value',
        name: this.pretty(yField)
      },

      series
    };
  }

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

    if (!data.length) {
      return null;
    }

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

    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'number') {
      return value === 1;
    }

    if (typeof value !== 'string') {
      return false;
    }

    const normalized = value.trim().toLowerCase();

    return (
      normalized === 'true' ||
      normalized === 'yes' ||
      normalized === '1' ||
      normalized === 'opportunity' ||
      normalized.startsWith('top quartile')
    );
  }

  private escapeHtml(value: string): string {

    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private heatmap(widget: any, data: any[]): any {

    const xField = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];

    const dimensionFields = this.dimensionFields(data);

    const yField =
      widget?.seriesField &&
      dimensionFields.includes(widget.seriesField) &&
      widget.seriesField !== xField
        ? widget.seriesField
        : dimensionFields.find(f => f !== xField);

    if (!xField || !yField || !measure) {
      return {};
    }

    const xs = [
      ...new Set(data.map(row => String(row[xField] ?? '')))
    ];

    const ys = [
      ...new Set(data.map(row => String(row[yField] ?? '')))
    ];

    const grouped = new Map<string, number>();

    data.forEach(row => {

      const x = xs.indexOf(String(row[xField] ?? ''));
      const y = ys.indexOf(String(row[yField] ?? ''));
      const value = this.numeric(row[measure]);

      if (value === null) {
        return;
      }

      const key = `${x}:${y}`;

      grouped.set(
        key,
        (grouped.get(key) ?? 0) + value
      );
    });

    const points = [...grouped.entries()].map(
      ([key, value]) => {
        const [x, y] = key.split(':').map(Number);
        return [x, y, value];
      }
    );

    const values = points.map(point => point[2]);

    return {
      tooltip: {
        position: 'top'
      },

      grid: {
        top: 45,
        bottom: 85,
        left: 90,
        right: 35
      },

      xAxis: {
        type: 'category',
        data: xs.map(v => this.formatLabel(v))
      },

      yAxis: {
        type: 'category',
        data: ys.map(v => this.formatLabel(v))
      },

      visualMap: {
        min: Math.min(0, ...values),
        max: Math.max(1, ...values),
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 5
      },

      series: [{
        type: 'heatmap',
        data: points
      }]
    };
  }

  private treemap(widget: any, data: any[]): any {

    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];

    if (!dimension || !measure) {
      return {};
    }

    const grouped = this.aggregate(
      data, dimension, measure
    );

    return {
      tooltip: {
        trigger: 'item'
      },

      series: [{
        type: 'treemap',
        roam: false,
        breadcrumb: { show: false },
        label: { show: true },
        data: [...grouped.entries()]
          .filter(([, value]) => value >= 0)
          .map(([name, value]) => ({
            name: this.formatLabel(name),
            value
          }))
      }]
    };
  }

  private funnel(widget: any, data: any[]): any {

    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];

    if (!dimension || !measure) {
      return {};
    }

    const stages = data
      .map(row => ({
        name: this.formatLabel(row[dimension]),
        value: this.numeric(row[measure])
      }))
      .filter(stage =>
        stage.value !== null && stage.value >= 0
      );

    const max = Math.max(
      1,
      ...stages.map(stage => stage.value ?? 0)
    );

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c}'
      },

      series: [{
        type: 'funnel',
        left: '10%',
        width: '80%',
        top: 25,
        bottom: 35,
        min: 0,
        max,
        sort: 'none',
        gap: 2,
        label: {
          show: true,
          position: 'inside'
        },
        data: stages
      }]
    };
  }

  private waterfall(widget: any, data: any[]): any {

    const dimension = this.dimension(widget, data);
    const measure = this.measures(widget, data)[0];

    if (!dimension || !measure) {
      return {};
    }

    const labels = data.map(row =>
      this.formatLabel(row[dimension])
    );

    const changes = data.map(row =>
      this.numeric(row[measure]) ?? 0
    );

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
        trigger: 'axis'
      },

      legend: {
        data: ['Increase', 'Decrease']
      },

      xAxis: {
        type: 'category',
        data: labels
      },

      yAxis: {
        type: 'value'
      },

      series: [
        {
          name: 'Offset',
          type: 'bar',
          stack: 'waterfall',
          silent: true,
          itemStyle: {
            color: 'transparent'
          },
          data: offsets
        },
        {
          name: 'Increase',
          type: 'bar',
          stack: 'waterfall',
          data: increases
        },
        {
          name: 'Decrease',
          type: 'bar',
          stack: 'waterfall',
          data: decreases
        }
      ]
    };
  }

  private dimension(widget: any, data: any[]): string | null {

    const keys = Object.keys(data[0]);

    const configured = widget?.xAxis ?? widget?.xaxis;

    if (
      typeof configured === 'string' &&
      keys.includes(configured)
    ) {
      return configured;
    }

    return this.dimensionFields(data)[0] ?? null;
  }

  private measures(widget: any, data: any[]): string[] {

    const keys = Object.keys(data[0]);

    const configured = widget?.yAxis ?? widget?.yaxis;

    if (Array.isArray(configured)) {

      const valid = configured.filter(
        (field: any) =>
          typeof field === 'string' &&
          keys.includes(field)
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

    const numeric = this.numericFields(data);
    return this.prioritizePrimaryMeasures(numeric);
  }

  private prioritizePrimaryMeasures(fields: string[]): string[] {
    if (fields.length <= 1) {
      return fields;
    }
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

  private seriesField(
    widget: any,
    data: any[],
    xField: string,
    measures: string[]
  ): string | null {

    const configured = widget?.seriesField;

    if (
      typeof configured === 'string' &&
      Object.keys(data[0]).includes(configured) &&
      configured !== xField &&
      !measures.includes(configured)
    ) {
      return configured;
    }

    return this.dimensionFields(data).find(
      field => field !== xField && !measures.includes(field)
    ) ?? null;
  }

  private numericFields(data: any[]): string[] {

    return Object.keys(data[0]).filter(field =>
      data.some(row =>
        typeof row[field] === 'number'
      )
    );
  }

  private dimensionFields(data: any[]): string[] {

    return Object.keys(data[0]).filter(field =>
      data.some(row =>
        typeof row[field] === 'string' &&
        !this.isNumericString(row[field])
      )
    );
  }

  private aggregate(
    data: any[],
    dimension: string,
    measure: string
  ): Map<string, number> {

    const grouped = new Map<string, number>();

    data.forEach(row => {

      const name = String(row[dimension] ?? '');
      const value = this.numeric(row[measure]);

      if (value === null) {
        return;
      }

      grouped.set(
        name,
        (grouped.get(name) ?? 0) + value
      );
    });

    return grouped;
  }

  private numeric(value: any): number | null {

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    const number = Number(value);

    return Number.isFinite(number)
      ? number
      : null;
  }

  private formatLabel(value: any): string {

    if (value === null || value === undefined) {
      return '';
    }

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

  private pretty(field: string): string {

    return field
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  private isNumericString(value: any): boolean {

    return typeof value === 'string'
      && value.trim() !== ''
      && Number.isFinite(Number(value));
  }
}