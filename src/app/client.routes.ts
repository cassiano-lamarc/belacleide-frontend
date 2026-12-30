import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
export const clientRoutes: Routes = [
  {
    path: 'reserva',
    loadComponent: () =>
      import('./features/booking/guest-reservation').then((m) => m.GuestReservation),
  },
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
    path: 'login/cliente',
    data: { area: 'cliente' },
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  { path: 'entrar', redirectTo: 'login/cliente' },
  {
    path: 'meus-agendamentos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/staff-calendar/calendar').then((m) => m.Calendar),
  },
  { path: '**', redirectTo: '' },
];
