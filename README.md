# AI Analytics Dashboard — Frontend (`ai-dashboard-ui`)

Angular 22 standalone + SSR frontend for the AI Analytics Dashboard, built around a crisp white theme, interactive Apache ECharts visualizations, live SSE agent streaming, multi-turn drill-down filtering, and human-in-the-loop semantic approval.

## Features

* **Conversational Analytics Workspace (`src/app/app.ts`, `src/app/app.html`, `src/app/app.css`)**
  * Command-bar prompt entry with suggested queries, session tracking (`sessionId`, `connectionId`), and one-click reset.
  * Live SSE streaming timeline from `/api/agent/stream` (`session`, `step`, `complete`, `error` events) with automatic fallback to `/api/analyze`.
  * Collapsible Agent Trace & SQL drawer with step observations and clipboard copy support.
  * Multi-turn drill-down filters triggered by clicking chart elements, with chip-based removal.
* **ECharts Factory & Visualization Support (`src/app/services/echart-factory.service.ts`, `src/app/app.config.ts`)**
  * Tree-shaken ECharts registration (`provideEchartsCore`) and `ngx-echarts` integration.
  * Supports `KPI_CARD`, `TABLE`, and chart types including `LINE_CHART`, `MULTI_LINE_CHART`, `AREA_CHART`, `BAR_CHART`, `STACKED_BAR`, `PIE_CHART`, `DONUT_CHART`, `SCATTER_PLOT`, `BUBBLE_CHART`, `HEATMAP`, `TREEMAP`, `FUNNEL_CHART`, and `WATERFALL_CHART`.
  * Opportunity/flag row highlighting and locale-aware formatting (`en-IN`).
* **Semantic Definition Approval (`src/app/semantic-approval/`)**
  * Review, edit business terms/aggregations, approve, or reject proposed semantic definitions per connection via `/api/admin/semantic/**`.
* **Files & Exports**
  * Renders downloadable file cards backed by the backend export endpoints.

## Project Structure

```text
src/
├── index.html
├── main.ts
├── main.server.ts
├── server.ts
├── styles.css
└── app/
    ├── app-shell.ts
    ├── app.config.ts
    ├── app.config.server.ts
    ├── app.routes.ts
    ├── app.routes.server.ts
    ├── app.ts
    ├── app.html
    ├── app.css
    ├── model/
    │   ├── chart-config.ts
    │   └── widget-definition.ts
    ├── semantic-approval/
    │   ├── semantic-approval.component.ts
    │   ├── semantic-approval.component.html
    │   └── semantic-approval.component.scss
    └── services/
        ├── agent.service.ts
        ├── chart-factory.service.ts
        ├── echart-factory.service.ts
        └── semantic-approval.service.ts
