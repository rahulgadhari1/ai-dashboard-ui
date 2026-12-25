import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./app').then(m => m.App)
  },
  {
    path: 'semantic-approval',
    loadComponent: () =>
      import('./semantic-approval/semantic-approval.component')
        .then(m => m.SemanticApprovalComponent)
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];