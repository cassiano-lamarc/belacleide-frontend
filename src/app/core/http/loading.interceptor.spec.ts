import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Subject, throwError } from 'rxjs';
import { LoadingService } from './loading.service';
import { loadingInterceptor, SKIP_LOADING } from './loading.interceptor';

describe('Loading interceptor', () => {
  it('counts parallel subscriptions and releases on success, cancellation and failure', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([loadingInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const client = TestBed.inject(HttpClient);
    const http = TestBed.inject(HttpTestingController);
    const loading = TestBed.inject(LoadingService);
    const lazy = client.get('/lazy');
    expect(loading.pendingCount()).toBe(0);
    lazy.subscribe();
    const cancelled = client.get('/cancel').subscribe();
    client.get('/fail').subscribe({ error: () => {} });
    expect(loading.pendingCount()).toBe(3);
    http.expectOne('/lazy').flush({});
    expect(loading.active()).toBe(true);
    const cancel = http.expectOne('/cancel');
    cancelled.unsubscribe();
    expect(cancel.cancelled).toBe(true);
    expect(loading.pendingCount()).toBe(1);
    http.expectOne('/fail').flush({}, { status: 500, statusText: 'Error' });
    expect(loading.active()).toBe(false);
    http.verify();
  });
  it('supports silent requests, and releases a raw session request even when the factory throws', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([loadingInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const loading = TestBed.inject(LoadingService);
    TestBed.inject(HttpClient)
      .get('/silent', { context: new HttpContext().set(SKIP_LOADING, true) })
      .subscribe();
    expect(loading.active()).toBe(false);
    TestBed.inject(HttpTestingController).expectOne('/silent').flush({});
    loading
      .track(() => {
        throw new Error('failed');
      })
      .subscribe({ error: () => {} });
    expect(loading.pendingCount()).toBe(0);
  });
  it('blocks only explicit operations and clears the overlay on error or cancellation', () => {
    const loading = TestBed.inject(LoadingService);
    const operation = new Subject<void>();
    const sub = loading.block('Confirmando…', () => operation).subscribe();
    expect(loading.blockingLabel()).toBe('Confirmando…');
    expect(loading.active()).toBe(false);
    loading.block('Outro', () => throwError(() => Error())).subscribe({ error: () => {} });
    expect(loading.blockingLabel()).toBe('Confirmando…');
    sub.unsubscribe();
    expect(loading.blockingLabel()).toBe('');
  });
});
