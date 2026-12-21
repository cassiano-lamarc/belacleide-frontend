import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TenantService } from '../tenant.service';
import { AuthService } from './auth.service';
export const authGuard: CanActivateFn = (_, state) =>
  inject(AuthService).signedIn() ||
  inject(Router).createUrlTree(['/login/cliente'], { queryParams: { returnUrl: state.url } });

export const businessGuard: CanActivateFn = (route, state) => {
  if (!route.queryParamMap.has('painel')) return true;
  const auth = inject(AuthService),
    router = inject(Router),
    tenant = inject(TenantService);
  if (!auth.signedIn())
    return router.createUrlTree(['/login/estabelecimento'], {
      queryParams: { returnUrl: state.url },
    });
  const list = auth.identity()?.memberships ?? [];
  if (list.length === 1) {
    tenant.select(list[0].establishmentId);
    return router.createUrlTree(['/painel']);
  }
  return true;
};
export const teamGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService),
    router = inject(Router);
  if (!auth.signedIn())
    return router.createUrlTree(['/login/estabelecimento'], {
      queryParams: { returnUrl: state.url },
    });
  if (
    route.queryParamMap.get('cadastro') === 'novo' &&
    route.routeConfig?.path === 'estabelecimento'
  )
    return true;
  return (
    (auth.identity()?.memberships.length ?? 0) > 0 ||
    router.createUrlTree(['/area-estabelecimento'])
  );
};

export const editEstablishmentGuard: CanActivateFn = (route) =>
  inject(AuthService)
    .identity()
    ?.memberships.some(
      (member) => member.establishmentId === route.paramMap.get('id') && member.role === 'Admin',
    ) || inject(Router).createUrlTree(['/area-estabelecimento']);
