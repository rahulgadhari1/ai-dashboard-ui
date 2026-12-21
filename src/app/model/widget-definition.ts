interface WidgetDefinition {

  widgetId?: string;

  title: string;

  type: string;

  dataSource: string;

  metric?: string;

  xAxis?: string;

  yAxis?: string[];

  width?: number;

  height?: number;

  drillDown?: boolean;

  chartCategory?: string;
}