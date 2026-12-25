import { Injectable, inject } from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import {
  Observable,
  map
} from 'rxjs';

// =====================================================
// BACKEND RESPONSE MODEL
// =====================================================

interface SemanticProposalApiResponse {
  id: number;
  term: string;
  kind: string;
  schema: string;
  table: string;
  column: string;
  aggregation: string | null;
  status: string;
}

// =====================================================
// ANGULAR UI MODEL
// =====================================================

export interface SemanticProposal {
  id: number;
  connectionId: string;
  schemaFingerprint: string;
  businessTerm: string;
  definitionKind: string;
  sourceSchema: string;
  sourceTable: string;
  sourceColumn: string;
  aggregation: string | null;
  status: string;
}

// =====================================================
// APPROVAL REQUEST MODEL
// =====================================================

export interface ApprovalRequest {
  connectionId: string;
  approvedBusinessTerm: string;
  aggregation: string | null;
}

// =====================================================
// SERVICE
// =====================================================

@Injectable({
  providedIn: 'root'
})
export class SemanticApprovalService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    'http://localhost:8090/api/admin/semantic';

  // =====================================================
  // GET PROPOSED SEMANTIC DEFINITIONS
  // =====================================================

  getProposals(
    connectionId = 'default'
  ): Observable<SemanticProposal[]> {

    const params = new HttpParams()
      .set('connectionId', connectionId);

    return this.http.get<SemanticProposalApiResponse[]>(
      `${this.apiUrl}/proposals`,
      { params }
    ).pipe(

      map(response => {

        const proposals = Array.isArray(response)
          ? response
          : [];

        return proposals.map(item => ({

          id: item.id,

          connectionId,

          schemaFingerprint: '',

          businessTerm: item.term ?? '',

          definitionKind: item.kind ?? '',

          sourceSchema: item.schema ?? '',

          sourceTable: item.table ?? '',

          sourceColumn: item.column ?? '',

          aggregation: item.aggregation ?? null,

          status: item.status ?? 'PROPOSED'

        }));

      })

    );
  }

  // =====================================================
  // APPROVE DEFINITION
  // =====================================================

  approve(
    id: number,
    request: ApprovalRequest
  ): Observable<unknown> {

    return this.http.post(
      `${this.apiUrl}/${id}/approve`,
      request
    );
  }

  // =====================================================
  // REJECT DEFINITION
  // =====================================================

  reject(
    id: number,
    connectionId = 'default'
  ): Observable<unknown> {

    return this.http.post(
      `${this.apiUrl}/${id}/reject`,
      {
        connectionId
      }
    );
  }
}