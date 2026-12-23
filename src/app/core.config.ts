import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './core/auth/auth.service';
import { loadingInterceptor } from './core/http/loading.interceptor';
import { authInterceptor } from './core/http/auth.interceptor';
// CurrencyPipe and other localized pipes need locale data before any view renders.
// The combined frontend and both standalone apps share this configuration.
registerLocaleData(localePt, 'pt-BR');

export const coreProviders = [
  provideBrowserGlobalErrorListeners(),
  provideAppInitializer(() => {
    if (environment.apiUrl) return firstValueFrom(inject(AuthService).restore());
    return undefined;
  }),
  provideHttpClient(
    withInterceptors([
      loadingInterceptor,
      (request, next) => {
        if (!environment.apiUrl && request.url.startsWith('/')) {
          return throwError(() => new Error('API indisponível neste ambiente.'));
        }
        return authInterceptor(request, next);
      },
    ]),
  ),
];
