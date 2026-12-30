import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { businessRoutes } from '../../business.routes';
import { clientRoutes } from '../../client.routes';
import { routes } from '../../app.routes';
import { AuthService } from './auth.service';

@Component({ template: 'Página' })
class TestPage {}

describe('Private routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(
          routes.map((route) =>
            route.loadChildren
              ? {
                  path: route.path,
                  children: (route.path === 'customer' ? clientRoutes : businessRoutes).map(
                    (child) =>
                      child.loadComponent
                        ? { ...child, loadComponent: undefined, component: TestPage }
                        : child,
                  ),
                }
              : route,
          ),
        ),
      ],
    });
  });

  for (const path of ['painel', 'equipe', 'servicos', 'estabelecimento', 'meus-agendamentos']) {
    it(`requires login when opening /${path} directly`, async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/' + path);
      const router = TestBed.inject(Router);
      expect(router.url).toBe(
        (path === 'meus-agendamentos'
          ? '/customer/login/cliente?returnUrl=%2Fcustomer'
          : '/business/login/estabelecimento?returnUrl=%2Fbusiness') +
          '%2F' +
          path,
      );
    });
  }

  it('keeps a customer without memberships out of management without opening registration', async () => {
    const auth = TestBed.inject(AuthService);
    auth.token.set('customer');
    const harness = await RouterTestingHarness.create('/painel');
    expect(TestBed.inject(Router).url).toBe('/business/area-estabelecimento');
    await harness.navigateByUrl('/estabelecimento?cadastro=novo');
    expect(TestBed.inject(Router).url).toBe('/business/estabelecimento?cadastro=novo');
  });

  it('allows an authenticated user and blocks returning after logout', async () => {
    const auth = TestBed.inject(AuthService);
    auth.token.set('access-token');
    auth.identity.set({
      user: { id: 'user', name: 'Admin', email: 'admin@example.com' },
      memberships: [
        {
          id: 'member',
          establishmentId: 'salon',
          establishmentName: 'Salão',
          role: 'Admin',
          jobTitle: 'Gerente',
        },
      ],
    });
    const harness = await RouterTestingHarness.create('/painel');
    expect(TestBed.inject(Router).url).toBe('/business/painel');
    auth.clear();
    await harness.navigateByUrl('/entrar');
    await harness.navigateByUrl('/painel');
    expect(TestBed.inject(Router).url).toBe(
      '/business/login/estabelecimento?returnUrl=%2Fbusiness%2Fpainel',
    );
  });
});
