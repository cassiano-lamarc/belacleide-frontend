import { inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/http/auth.interceptor';
export const coreProviders = [
  provideBrowserGlobalErrorListeners(),
  provideAppInitializer(() => firstValueFrom(inject(AuthService).restore())),
  provideHttpClient(withInterceptors([authInterceptor])),
];
