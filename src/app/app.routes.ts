import { Routes, RedirectFunction } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';

function legacy(prefix: string): RedirectFunction {
  return ({ url, queryParams, fragment }) =>
    inject(Router).createUrlTree([prefix, ...url.map((segment) => segment.path)], {
      queryParams,
      fragment: fragment ?? undefined,
    });
}

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [
      (route) =>
        route.queryParams['establishment']
          ? inject(Router).createUrlTree(['/customer'], { queryParams: route.queryParams })
          : true,
    ],
    loadComponent: () => import('./home').then((m) => m.Home),
  },
  { path: 'termos-de-uso', loadComponent: () => import('./terms').then((m) => m.Terms) },
  { path: 'admin-bela-cleide-adm', loadComponent: () => import('./admin').then((m) => m.Admin) },
  {
    path: 'business',
    loadChildren: () => import('./business.routes').then((m) => m.businessRoutes),
  },
  { path: 'customer', loadChildren: () => import('./client.routes').then((m) => m.clientRoutes) },
  ...['meus-dados', 'agendar/:token', 'login/cliente', 'meus-agendamentos', 'entrar'].map(
    (path) => ({ path, redirectTo: legacy('/customer') }),
  ),
  ...[
    'area-estabelecimento',
    'login/estabelecimento',
    'painel',
    'estabelecimento/:id/editar',
    'estabelecimento',
    'equipe',
    'servicos',
    'convite',
  ].map((path) => ({ path, redirectTo: legacy('/business') })),
  { path: '**', redirectTo: '' },
];
