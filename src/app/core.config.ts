import { inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/http/auth.interceptor';
export const coreProviders = [
  provideBrowserGlobalErrorListeners(),
  provideAppInitializer(() => {
    if (environment.apiUrl) return firstValueFrom(inject(AuthService).restore());
    return undefined;
  }),
  provideHttpClient(
    withInterceptors([
      (request, next) => {
        if (!environment.apiUrl && request.url.startsWith('/')) {
          return throwError(() => new Error('API indisponível neste ambiente.'));
        }
        return authInterceptor(request, next);
      },
    ]),
  ),
];
