import { Routes } from '@angular/router';
import {
  authGuard,
  businessGuard,
  editEstablishmentGuard,
  teamGuard,
} from './core/auth/auth.guard';
export const routes: Routes = [
  {
    path: 'meus-dados',
    canActivate: [authGuard],
    loadComponent: () => import('./features/auth/customer-profile').then((m) => m.CustomerProfile),
  },
  { path: '', loadComponent: () => import('./features/booking/booking').then((m) => m.Booking) },
  {
    path: 'agendar/:token',
    loadComponent: () => import('./features/booking/booking').then((m) => m.Booking),
  },
  {
    path: 'area-estabelecimento',
    canActivate: [businessGuard],
    loadComponent: () => import('./features/business/business').then((m) => m.Business),
  },
  {
    path: 'login/cliente',
    data: { area: 'cliente' },
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'login/estabelecimento',
    data: { area: 'estabelecimento' },
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  { path: 'entrar', loadComponent: () => import('./features/auth/login').then((m) => m.Login) },
  {
    path: 'meus-agendamentos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/staff-calendar/calendar').then((m) => m.Calendar),
  },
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
