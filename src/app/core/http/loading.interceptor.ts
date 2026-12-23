import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { LoadingService } from './loading.service';

/** Opt out of the global bar for intentionally silent background requests. */
export const SKIP_LOADING = new HttpContextToken(() => false);

export const loadingInterceptor: HttpInterceptorFn = (request, next) => {
  const loading = inject(LoadingService);
  return request.context.get(SKIP_LOADING) ? next(request) : loading.track(() => next(request));
};
