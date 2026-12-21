import { InjectionToken } from '@angular/core';
export const APP_AREA = new InjectionToken<'cliente' | 'estabelecimento' | 'combined'>('APP_AREA', {
  providedIn: 'root',
  factory: () => 'combined',
});
