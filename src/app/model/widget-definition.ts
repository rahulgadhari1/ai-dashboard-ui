export interface WidgetDefinition {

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

export interface AgentStepLogItem {
  step?: number;
  thought?: string;
  toolName?: string;
  status?: string;
  candidateSql?: string;
  sqlHash?: string;
  observation?: string;
}