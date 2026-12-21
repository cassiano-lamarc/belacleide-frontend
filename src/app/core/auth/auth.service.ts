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
} from 'rxjs';
import { ApiService } from '../http/api.service';
import { Identity } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly area = inject(APP_AREA);
  private readonly api = inject(ApiService);
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly router = inject(Router);
  private renewal?: Observable<{ token: string }>;
  private generation = 0;
  readonly token = signal('');
  readonly identity = signal<Identity | null>(null);
  readonly signedIn = computed(() => !!this.token());
  private sessionPost<T>(path: string, body: unknown = {}) {
    return this.http.post<T>(environment.apiUrl + '/auth/' + path, body, {
      withCredentials: true,
      headers: { 'X-Session-Request': '1' },
    });
  }
  login(idToken: string, area = 'cliente') {
    return this.sessionPost<{ token: string }>('google', { idToken, area }).pipe(
      tap((r) => {
        this.generation++;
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
      catchError(() => of(null)),
    );
  }
  clear() {
    this.generation++;
    this.token.set('');
    this.identity.set(null);
  }
  requireLogin() {
    this.clear();
    const business =
      this.area === 'estabelecimento' ||
      /^\/(painel|equipe|servicos|estabelecimento|area-estabelecimento)([/?]|$)/.test(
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
