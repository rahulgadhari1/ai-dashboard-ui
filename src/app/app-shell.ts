// src/app/app-shell.ts
import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="top-nav">
      <div class="nav-inner">
        <a routerLink="/dashboard" class="brand">
          <span class="brand-mark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 3v18h18"/>
              <path d="m19 9-5 5-4-4-3 3"/>
            </svg>
          </span>
          <span class="brand-text">AI Analytics</span>
          <span class="brand-tag">Workspace</span>
        </a>

        <nav class="nav-pills">
          <a routerLink="/dashboard" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: false }">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="9" rx="1"/>
              <rect x="14" y="3" width="7" height="5" rx="1"/>
              <rect x="14" y="12" width="7" height="9" rx="1"/>
              <rect x="3" y="16" width="7" height="5" rx="1"/>
            </svg>
            Dashboard
          </a>

          <a routerLink="/semantic-approval" routerLinkActive="active">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 12l2 2 4-4"/>
              <circle cx="12" cy="12" r="9"/>
            </svg>
            Semantic Approval
          </a>
        </nav>
      </div>
    </header>

    <main class="app-main">
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    .top-nav {
      position: sticky;
      top: 0;
      z-index: 100;
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border-light);
    }

    .nav-inner {
      max-width: 1520px;
      margin: 0 auto;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text-primary);
    }

    .brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
    }

    .brand-text {
      font-weight: 700;
      font-size: 16px;
      letter-spacing: -0.02em;
    }

    .brand-tag {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-muted);
      background: var(--bg-subtle);
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--border-light);
    }

    .nav-pills {
      display: flex;
      gap: 6px;
      background: var(--bg-subtle);
      padding: 4px;
      border-radius: 12px;
      border: 1px solid var(--border-light);
    }

    .nav-pills a {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 7px 14px;
      border-radius: 9px;
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-secondary);
      transition: all 0.18s ease;
    }

    .nav-pills a:hover {
      color: var(--text-primary);
    }

    .nav-pills a.active {
      background: #ffffff;
      color: var(--accent-primary);
      box-shadow: var(--shadow-xs);
    }

    .app-main {
      min-height: calc(100vh - 61px);
    }

    @media (max-width: 640px) {
      .nav-inner {
        padding: 10px 16px;
      }
      .brand-tag {
        display: none;
      }
    }
  `]
})
export class AppShell {}