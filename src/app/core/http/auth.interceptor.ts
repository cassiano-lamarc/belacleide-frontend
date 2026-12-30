import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { FeedbackService } from './feedback.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const feedback = inject(FeedbackService);
  if (!request.url.startsWith(environment.apiUrl + '/')) return next(request);
  const token = auth.token();
  const authenticated = token
    ? request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })
    : request;
  const sessionEndpoint =
    request.url.startsWith(environment.apiUrl + '/auth/') && !request.url.endsWith('/me');
  return next(authenticated).pipe(
    catchError((error: HttpErrorResponse) => {
      if (
        error.status === 403 &&
        error.error?.code === 'TermsAcceptanceRequired' &&
        auth.token() === token
      ) {
        auth.requiredTerms.set(error.error);
        return throwError(() => error);
      }
      if (error.status !== 401 || !token || sessionEndpoint) return throwError(() => error);
      if (!auth.token()) {
        auth.requireLogin();
        return throwError(() => error);
      }
      // A late 401 may belong to the token that another request already renewed.
      const renewal =
        auth.token() && auth.token() !== token ? of({ token: auth.token() }) : auth.renewSession();
      return renewal.pipe(
        switchMap(() =>
          next(request.clone({ setHeaders: { Authorization: 'Bearer ' + auth.token() } })),
        ),
        catchError((failure: HttpErrorResponse) => {
          if (failure.status === 401) auth.requireLogin();
          return throwError(() => failure);
        }),
      );
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 403 && error.error?.code === 'TermsAcceptanceRequired') {
        if (auth.token()) auth.requiredTerms.set(error.error);
        return throwError(() => error);
      }
      feedback.fail(
        error.status === 0
          ? 'Não foi possível conectar à API.'
          : (error.error?.title ?? 'Não foi possível concluir a operação.'),
      );
      return throwError(() => error);
    }),
  );
};
