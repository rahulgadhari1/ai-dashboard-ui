import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AgentStreamEvent {
  event: 'session' | 'step' | 'complete' | 'error' | string;
  data: any;
}

export interface AgentStreamRequest {
  sessionId?: string;
  connectionId?: string;
  message: string;
  drillDownFilters?: Record<string, string>;
  includeDashboard?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AgentService {

  private api =
    'http://localhost:8090/api/analyze';

  private streamApi =
    'http://localhost:8090/api/agent/stream';

  constructor(private http: HttpClient) {}

  analyze(prompt: string) {
    return this.http.post<any>(
      this.api,
      { prompt }
    );
  }

  streamAnalyze(request: AgentStreamRequest): Observable<AgentStreamEvent> {
    return new Observable<AgentStreamEvent>(observer => {
      const controller = new AbortController();

      fetch(this.streamApi, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream'
        },
        body: JSON.stringify({
          sessionId: request.sessionId,
          connectionId: request.connectionId ?? 'default',
          message: request.message,
          drillDownFilters: request.drillDownFilters ?? {},
          includeDashboard: request.includeDashboard ?? true
        }),
        signal: controller.signal
      })
        .then(async response => {
          if (!response.ok || !response.body) {
            throw new Error(`Stream request failed (${response.status})`);
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            buffer += decoder.decode(value, { stream: true });
            const frames = buffer.split(/\r?\n\r?\n/);
            buffer = frames.pop() ?? '';

            for (const frame of frames) {
              const parsed = this.parseSseFrame(frame);
              if (parsed) {
                observer.next(parsed);
              }
            }
          }

          if (buffer.trim()) {
            const parsed = this.parseSseFrame(buffer);
            if (parsed) {
              observer.next(parsed);
            }
          }

          observer.complete();
        })
        .catch(err => {
          if (controller.signal.aborted) {
            observer.complete();
            return;
          }
          observer.error(err);
        });

      return () => controller.abort();
    });
  }

  private parseSseFrame(frame: string): AgentStreamEvent | null {
    const lines = frame.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) {
        continue;
      }
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (!dataLines.length) {
      return null;
    }

    const rawData = dataLines.join('\n');
    let data: any = rawData;
    try {
      data = JSON.parse(rawData);
    } catch {
      // keep raw string if non-JSON
    }

    return { event: eventName, data };
  }
}