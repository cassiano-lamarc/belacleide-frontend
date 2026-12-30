import { validCustomerName } from '../customer-name';
import { APP_AREA } from '../area';
import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  catchError,
  finalize,
  Observable,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { LoadingService } from '../http/loading.service';
import { ApiService } from '../http/api.service';
import { Identity } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly area = inject(APP_AREA);
  private readonly api = inject(ApiService);
  private readonly loading = inject(LoadingService);
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly router = inject(Router);
  private renewal?: Observable<{ token: string }>;
  private generation = 0;
  readonly requiredTerms = signal<{ version: string; document: string } | null>(null);
  acceptTerms(version: string) {
    return this.api.post('/auth/terms/accept', { version, accepted: true }).pipe(
      tap(() => this.requiredTerms.set(null)),
      switchMap(() => this.refresh()),
    );
  }
  readonly token = signal('');
  readonly suggestedName = signal('');
  readonly identity = signal<Identity | null>(null);
  readonly signedIn = computed(() => !!this.token());
  readonly needsName = computed(() => {
    const user = this.identity()?.user;
    return !!user && (user.customerEnabled === false || !validCustomerName(user.name));
  });
  updateProfile(name: string, phoneNumber: string) {
    return this.api
      .put<{ name: string; phoneNumber: string; customerEnabled: boolean }>('/auth/me/name', {
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
      })
      .pipe(
        tap((saved) => {
          this.suggestedName.set('');
          this.identity.update((current) =>
            current
              ? {
                  ...current,
                  user: {
                    ...current.user,
                    name: saved.name,
                    phoneNumber: saved.phoneNumber,
                    customerEnabled: saved.customerEnabled,
                  },
                }
              : null,
          );
        }),
      );
  }
  private sessionPost<T>(path: string, body: unknown = {}) {
    return this.loading.track(() =>
      this.http.post<T>(environment.apiUrl + '/auth/' + path, body, {
        withCredentials: true,
        headers: { 'X-Session-Request': '1' },
      }),
    );
  }
  emailLogin(email: string, password: string, business: boolean) {
    return this.sessionPost<{ token: string }>('email/login?business=' + business, {
      email,
      password,
    }).pipe(
      tap((result) => {
        this.generation++;
        this.token.set(result.token);
        this.suggestedName.set('');
      }),
      switchMap(() => this.refresh()),
    );
  }
  emailRequest<T>(path: string, body: unknown) {
    return this.sessionPost<T>('email/' + path, body);
  }
  terms() {
    return this.api.get<{ version: string; document: string }>('/auth/terms');
  }
  login(idToken: string, area = 'cliente') {
    return this.sessionPost<{ token: string; suggestedName?: string | null }>('google', {
      idToken,
      area,
    }).pipe(
      tap((r) => {
        this.generation++;
        this.suggestedName.set(validCustomerName(r.suggestedName) ? r.suggestedName!.trim() : '');
        this.token.set(r.token);
      }),
    );
  }
  enableProfile(area: string) {
    return this.api.post('/auth/profile', { area });
  }
  // Existing callers use refresh() to reload the user's memberships.
  refresh() {
    return this.api.get<Identity>('/auth/me').pipe(tap((r) => this.identity.set(r)));
  }
  renewSession() {
    if (!this.renewal) {
      const generation = this.generation;
      this.renewal = this.sessionPost<{ token: string }>('refresh').pipe(
        tap((r) => {
          if (generation === this.generation) this.token.set(r.token);
        }),
        catchError((error: HttpErrorResponse) => {
          if (error.status === 401 && generation === this.generation) this.clear();
          return throwError(() => error);
        }),
        finalize(() => {
          this.renewal = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.renewal;
  }
  restore() {
    sessionStorage.removeItem('bc-token');
    return this.renewSession().pipe(
      switchMap(() => this.refresh()),
      timeout({
        first: 5000,
        with: () => {
          this.clear();
          return of(null);
        },
      }),
      catchError(() => of(null)),
    );
  }
  clear() {
    this.requiredTerms.set(null);
    this.generation++;
    this.token.set('');
    this.identity.set(null);
    this.suggestedName.set('');
  }
  requireLogin() {
    this.clear();
    const business =
      this.area === 'estabelecimento' ||
      /^\/(business|painel|equipe|servicos|estabelecimento|area-estabelecimento)([/?]|$)/.test(
        this.router.url,
      );
    void this.router.navigate([business ? '/login/estabelecimento' : '/login/cliente'], {
      queryParams: { returnUrl: this.router.url },
    });
  }
  logout() {
    const pending: Observable<unknown> = this.renewal ?? of(null);
    this.clear();
    return pending.pipe(
      catchError(() => of(null)),
      switchMap(() => this.sessionPost<void>('logout')),
    );
  }
}
