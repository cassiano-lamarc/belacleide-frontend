import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { LoadingService } from './core/http/loading.service';
import { Subject } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { environment } from '../environments/environment';
describe('Application shell', () => {
  it('shows only public choices on entry', async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: '', loadComponent: () => import('./home').then((m) => m.Home) }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Estabelecimento');
    expect(fixture.nativeElement.querySelector('nav').textContent).toContain('Quero agendar');
  });
  it('makes the shell inert only while a critical operation is in progress', () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const request = new Subject<void>();
    TestBed.inject(LoadingService)
      .block('Confirmando…', () => request)
      .subscribe();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[inert] main')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-loading-overlay')).not.toBeNull();
    request.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[inert] main')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-loading-overlay')).toBeNull();
  });
  it('logs out locally and redirects to login immediately even if the server fails', () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const app = TestBed.createComponent(App).componentInstance;
    const auth = TestBed.inject(AuthService);
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    auth.token.set('access-token');
    auth.identity.set({
      user: { id: 'u', name: 'Ana', email: 'ana@example.com' },
      memberships: [],
    });
    app.logout();
    expect(auth.signedIn()).toBe(false);
    expect(auth.identity()).toBeNull();
    expect(navigation).toHaveBeenCalledWith('/login/cliente', { replaceUrl: true });
    TestBed.inject(HttpTestingController)
      .expectOne(environment.apiUrl + '/auth/logout')
      .flush(null, { status: 500, statusText: 'Server error' });
    expect(auth.signedIn()).toBe(false);
    TestBed.inject(HttpTestingController).verify();
  });
});
