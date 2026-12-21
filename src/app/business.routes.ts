import { Routes } from '@angular/router';
import {
  authGuard,
  businessGuard,
  editEstablishmentGuard,
  teamGuard,
} from './core/auth/auth.guard';
export const businessRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'area-estabelecimento' },

  {
    path: 'area-estabelecimento',
    canActivate: [businessGuard],
    loadComponent: () => import('./features/business/business').then((m) => m.Business),
  },
  {
    path: 'login/estabelecimento',
    data: { area: 'estabelecimento' },
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  { path: 'entrar', redirectTo: 'login/estabelecimento' },

  {
    path: 'painel',
    canActivate: [teamGuard],
    loadComponent: () =>
      import('./features/staff-calendar/management-calendar').then((m) => m.ManagementCalendar),
    data: { team: true },
  },
  {
    path: 'estabelecimento/:id/editar',
    canActivate: [teamGuard, editEstablishmentGuard],
    loadComponent: () =>
      import('./features/establishment/edit-establishment').then((m) => m.EditEstablishment),
  },
  {
    path: 'estabelecimento',
    canActivate: [teamGuard],
    loadComponent: () =>
      import('./features/establishment/establishment').then((m) => m.EstablishmentPage),
  },
  {
    path: 'equipe',
    canActivate: [teamGuard],
    loadComponent: () => import('./features/staff/staff').then((m) => m.StaffPage),
  },
  {
    path: 'servicos',
    canActivate: [teamGuard],
    loadComponent: () => import('./features/service-catalog/catalog').then((m) => m.Catalog),
  },
  {
    path: 'convite',
    loadComponent: () => import('./features/staff/invitation').then((m) => m.InvitationPage),
  },
  { path: '**', redirectTo: '' },
];
