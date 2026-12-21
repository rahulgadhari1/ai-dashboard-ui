import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class AgentService {

  private api =
    'http://localhost:8090/api/analyze';

  constructor(private http: HttpClient) {}

  analyze(prompt: string) {
    return this.http.post<any>(
      this.api,
      { prompt }
    );
  }
}