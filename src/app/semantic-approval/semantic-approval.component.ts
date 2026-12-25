import {
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  SemanticApprovalService,
  SemanticProposal
} from '../services/semantic-approval.service';

@Component({
  selector: 'app-semantic-approval',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './semantic-approval.component.html',
  styleUrl: './semantic-approval.component.scss'
})
export class SemanticApprovalComponent implements OnInit {

  private readonly approvalService =
    inject(SemanticApprovalService);

  connectionId = 'default';

  proposals = signal<SemanticProposal[]>([]);

  loading = signal(false);

  error = signal('');

  success = signal('');

  busyIds = signal<Set<number>>(new Set());

  ngOnInit(): void {
    this.loadProposals();
  }

  loadProposals(): void {

    this.loading.set(true);
    this.error.set('');
    this.success.set('');

    this.approvalService
      .getProposals(this.connectionId)
      .subscribe({
        next: data => {
          this.proposals.set(data);
          this.loading.set(false);
        },
        error: err => {
          this.error.set(
            err?.error?.message ??
            'Unable to load semantic proposals.'
          );
          this.loading.set(false);
        }
      });
  }

  approve(proposal: SemanticProposal): void {

    if (this.isBusy(proposal.id)) {
      return;
    }

    this.setBusy(proposal.id, true);
    this.error.set('');

    this.approvalService.approve(
      proposal.id,
      {
        connectionId: this.connectionId,
        approvedBusinessTerm: proposal.businessTerm,
        aggregation: proposal.aggregation
      }
    ).subscribe({
      next: () => {
        this.removeProposal(proposal.id);
        this.success.set(
          `Approved: ${proposal.businessTerm}`
        );
        this.setBusy(proposal.id, false);
      },
      error: err => {
        this.error.set(
          err?.error?.message ??
          `Approval failed for ${proposal.businessTerm}`
        );
        this.setBusy(proposal.id, false);
      }
    });
  }

  reject(proposal: SemanticProposal): void {

    if (this.isBusy(proposal.id)) {
      return;
    }

    if (!confirm(
      `Reject semantic definition "${proposal.businessTerm}"?`
    )) {
      return;
    }

    this.setBusy(proposal.id, true);
    this.error.set('');

    this.approvalService.reject(
      proposal.id,
      this.connectionId
    ).subscribe({
      next: () => {
        this.removeProposal(proposal.id);
        this.success.set(
          `Rejected: ${proposal.businessTerm}`
        );
        this.setBusy(proposal.id, false);
      },
      error: err => {
        this.error.set(
          err?.error?.message ??
          `Rejection failed for ${proposal.businessTerm}`
        );
        this.setBusy(proposal.id, false);
      }
    });
  }

  isBusy(id: number): boolean {
    return this.busyIds().has(id);
  }

  private setBusy(
    id: number,
    busy: boolean
  ): void {

    const next = new Set(this.busyIds());

    if (busy) {
      next.add(id);
    } else {
      next.delete(id);
    }

    this.busyIds.set(next);
  }

  private removeProposal(id: number): void {
    this.proposals.update(
      items => items.filter(item => item.id !== id)
    );
  }
}