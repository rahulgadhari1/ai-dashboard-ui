import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive
  ],
  template: `
    <nav class="app-navigation">
      <a
        routerLink="/dashboard"
        routerLinkActive="active">
        AI Dashboard
      </a>

      <a
        routerLink="/semantic-approval"
        routerLinkActive="active">
        Semantic Approval
      </a>
    </nav>

    <router-outlet></router-outlet>
  `,
  styles: [`
    .app-navigation {
      display: flex;
      gap: 12px;
      padding: 12px 24px;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
    }

    .app-navigation a {
      padding: 10px 16px;
      border-radius: 8px;
      text-decoration: none;
      color: #334155;
      font-weight: 600;
    }

    .app-navigation a.active {
      background: #2563eb;
      color: #ffffff;
    }
  `]
})
export class AppShell {}